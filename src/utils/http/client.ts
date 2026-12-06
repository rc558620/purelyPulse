import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
  type RawAxiosHeaders,
} from 'axios';
import {
  DEFAULT_CANCELED_MESSAGE,
  DEFAULT_HTTP_ERROR_MESSAGE,
  DEFAULT_UNAUTHORIZED_MESSAGE,
  HTTP_CONFIG,
} from './config';
import type { HttpErrorKind } from './errors';
import {
  isBusinessEnvelope,
  isSuccessEnvelope,
  readEnvelopeMessage,
  resolveErrorMessage,
} from './response';
import type {
  HttpClientContract,
  HttpClientRuntimeConfig,
  HttpErrorContext,
  HttpMethodWithBody,
  HttpRequestConfig,
  HttpRequestOptions,
} from './types';
import { ApiError as HttpApiError } from './types';

const runtimeConfig: HttpClientRuntimeConfig = {};

/**
 * 刷新 token 进行中的 Promise（防止并发重复刷新）
 */
let refreshPromise: Promise<string> | null = null;

/**
 * 本轮「会话失效」是否已派发过。
 * 并发请求同时 401 时，onUnauthorized 会清会话并跳转登录；
 * 重复派发等于重复跳转 + 重复清缓存，故一轮只派发一次，token 刷新成功后复位。
 */
let unauthorizedDispatched = false;

/**
 * 生成本次请求的追踪 ID（用于后端链路排查）。
 * 无 crypto.randomUUID 的环境（旧浏览器 / 非安全上下文）降级为时间戳 + 随机串。
 */
export const createRequestId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

/**
 * 判断请求体是否为「自带 Content-Type」的类型。
 * URLSearchParams / Blob / 二进制 / 纯字符串由浏览器或调用方决定 Content-Type，
 * 强行覆盖成 application/json 会让后端解析失败。
 */
const hasOwnContentType = (data: unknown): boolean => {
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return true;
  }

  if (typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams) {
    return true;
  }

  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return true;
  }

  if (typeof ArrayBuffer !== 'undefined' && (data instanceof ArrayBuffer || ArrayBuffer.isView(data))) {
    return true;
  }

  return typeof data === 'string';
};

const shouldAttachJsonContentType = (config: InternalAxiosRequestConfig): boolean => {
  if (!config.data) {
    return false;
  }

  if (hasOwnContentType(config.data)) {
    return false;
  }

  const method = config.method?.toLowerCase();
  return method === 'post' || method === 'put' || method === 'patch';
};

/**
 * 判断是否为「主动取消」：组件卸载、切换筛选 / Tab 时上层 abort 了请求。
 * axios 会抛 code = ERR_CANCELED 的 CanceledError，它不是故障，不应提示或上报。
 */
const isRequestCanceled = (error: unknown): error is AxiosError =>
  axios.isAxiosError(error) && error.code === AxiosError.ERR_CANCELED;

/**
 * 可安全重放的幂等方法。
 * 写操作（post / put / patch / delete）401 后重放可能重复提交且无幂等键，一律不重试。
 */
const RETRYABLE_METHODS = new Set(['get', 'head', 'options']);

const isRetryableMethod = (method?: string): boolean =>
  RETRYABLE_METHODS.has(method?.toLowerCase() ?? 'get');

const emitError = (error: HttpApiError, context: HttpErrorContext): void => {
  const config = context.config;

  // 主动取消不是故障：不弹提示、不上报，只把标记透给调用方
  if (error.isCanceled) {
    return;
  }

  if (error.statusCode === 401 && error.message === DEFAULT_HTTP_ERROR_MESSAGE) {
    error.message = DEFAULT_UNAUTHORIZED_MESSAGE;
  }

  if (!config?.skipGlobalErrorHandler) {
    runtimeConfig.onError?.(error, { suppressToast: config?.suppressErrorToast });
  }

  /*
   * 401 登出跳转一轮只派发一次：
   * 并发请求会在同一时刻全部 401，逐个派发会重复清会话、重复跳转登录。
   * token 刷新成功（说明登录态已恢复）或重新注入配置时复位。
   */
  if (error.statusCode === 401 && !config?.skipUnauthorizedHandler && !unauthorizedDispatched) {
    unauthorizedDispatched = true;
    runtimeConfig.onUnauthorized?.(error);
  }
};

const unwrapBusinessData = <T>(payload: unknown, response: AxiosResponse, config: HttpRequestConfig): T => {
  if (config.skipBusinessEnvelopeUnwrap) {
    return payload as T;
  }

  if (!isBusinessEnvelope<T>(payload)) {
    return payload as T;
  }

  if (isSuccessEnvelope(payload)) {
    return (payload.data ?? payload) as T;
  }

  const apiError = new HttpApiError(readEnvelopeMessage(payload) ?? config.errorMessage ?? DEFAULT_HTTP_ERROR_MESSAGE, {
    statusCode: response.status,
    businessCode: payload.code,
    response,
  });

  emitError(apiError, { config, response });
  throw apiError;
};

const normalizeHttpError = (error: unknown, config?: HttpRequestConfig): HttpApiError => {
  if (error instanceof HttpApiError) {
    return error;
  }

  // 取消请求：转成带 isCanceled 标记的 ApiError，跳过全局提示与上报
  if (isRequestCanceled(error)) {
    return new HttpApiError(DEFAULT_CANCELED_MESSAGE, {
      statusCode: error.response?.status,
      cause: error,
      isCanceled: true,
    });
  }

  if (axios.isAxiosError(error)) {
    // 网络中断 / 超时没有响应状态码，需要显式标注语义分类
    const transportKind: HttpErrorKind | undefined =
      error.code === AxiosError.ERR_NETWORK
        ? 'network'
        : error.code === AxiosError.ECONNABORTED
          ? 'timeout'
          : undefined;

    const normalized = new HttpApiError(resolveErrorMessage(error, config?.errorMessage), {
      statusCode: error.response?.status,
      response: error.response,
      cause: error,
      ...(transportKind ? { kind: transportKind } : {}),
    });

    emitError(normalized, { config, response: error.response, axiosError: error });
    return normalized;
  }

  const normalized = new HttpApiError(resolveErrorMessage(error, config?.errorMessage), {
    cause: error,
  });

  emitError(normalized, { config });
  return normalized;
};

export const configureHttpClient = (config: HttpClientRuntimeConfig): void => {
  Object.assign(runtimeConfig, config);
  // 注入配置意味着新的会话上下文：复位本轮登出派发标记
  unauthorizedDispatched = false;
};

/**
 * 清空运行时配置（测试隔离 / 主动登出）。
 * 只 merge 不重置会让旧 token 与旧回调跨会话残留。
 */
export const resetHttpClientRuntimeConfig = (): void => {
  (Object.keys(runtimeConfig) as (keyof HttpClientRuntimeConfig)[]).forEach((key) => {
    delete runtimeConfig[key];
  });
  unauthorizedDispatched = false;
  refreshPromise = null;
};

/** 判断错误是否为「请求被主动取消」（组件卸载 / 筛选切换 abort）。 */
export const isCanceledError = (error: unknown): boolean =>
  error instanceof HttpApiError && (error.isCanceled === true || error.kind === 'canceled');

export const httpClient = axios.create({
  baseURL: HTTP_CONFIG.baseURL,
  timeout: HTTP_CONFIG.timeout,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

httpClient.interceptors.request.use((config) => {
  const requestConfig = config as InternalAxiosRequestConfig & HttpRequestConfig;
  const headers = AxiosHeaders.from(requestConfig.headers);
  headers.set('X-Request-Id', headers.get('X-Request-Id') ?? createRequestId());

  if (shouldAttachJsonContentType(requestConfig) && !headers.get('Content-Type')) {
    headers.set('Content-Type', 'application/json;charset=UTF-8');
  }

  const token = !requestConfig.skipAuth ? runtimeConfig.getAccessToken?.() : undefined;
  if (token && !headers.get('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  requestConfig.headers = headers;
  return requestConfig;
});

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as HttpRequestConfig | undefined;

    // 401 时尝试自动刷新 token
    // 排除 refresh 接口本身、已跳过 auth 的请求、已重试过的请求、非幂等写操作，
    // 以及 skipTokenRefresh 声明「401 是业务错误而非登录态失效」的请求（如改密时当前密码错误）
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      config &&
      !config.skipAuth &&
      !config.__isRetryRequest &&
      !config.skipTokenRefresh &&
      isRetryableMethod(config.method) &&
      runtimeConfig.refreshAccessToken &&
      runtimeConfig.getRefreshToken
    ) {
      const refreshToken = runtimeConfig.getRefreshToken();

      if (refreshToken) {
        try {
          /*
           * 复用进行中的 refresh Promise，避免并发请求同时刷新。
           * onTokenRefreshed 放在 Promise 内部只调用一次：
           * 并发等待的多个请求若各自回调，会重复清缓存、重复广播会话变更事件。
           */
          if (!refreshPromise) {
            refreshPromise = runtimeConfig.refreshAccessToken(refreshToken)
              .then((newAccessToken) => {
                // 刷新成功说明登录态已恢复：复位登出派发标记，允许后续真正失效时再次派发
                unauthorizedDispatched = false;
                runtimeConfig.onTokenRefreshed?.(newAccessToken);
                return newAccessToken;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }

          const newAccessToken = await refreshPromise;

          // 重试原始请求：走 AxiosHeaders.set 统一写入，避免大小写重复键导致旧 token 残留
          // config.headers 的联合类型（AxiosHeaders | Partial<RawAxiosHeaders>）与 from() 入参不兼容，
          // 需收窄为 RawAxiosHeaders；运行时 from() 对两种形态都能正确处理。
          const retryHeaders = AxiosHeaders.from(config.headers as RawAxiosHeaders | undefined);
          retryHeaders.set('Authorization', `Bearer ${newAccessToken}`);
          config.headers = retryHeaders;
          config.__isRetryRequest = true;

          return httpClient.request(config);
        } catch {
          // 刷新失败：清除 token，走正常 401 流程
        }
      }
    }

    return Promise.reject(normalizeHttpError(error, config));
  },
);

const request = async <T = unknown, D = unknown>(config: HttpRequestConfig<D>): Promise<T> => {
  try {
    const response = await httpClient.request<unknown, AxiosResponse<unknown>, D>(config);
    return unwrapBusinessData<T>(response.data, response, config);
  } catch (error) {
    throw normalizeHttpError(error, config);
  }
};

const requestWithBody = <T = unknown, D = unknown>(
  method: HttpMethodWithBody,
  url: string,
  data?: D,
  config?: HttpRequestOptions<D>,
): Promise<T> => request<T, D>({
  ...config,
  method,
  url,
  data,
});

export const http: HttpClientContract = {
  request,
  get: <T = unknown>(url: string, config?: HttpRequestOptions) =>
    request<T>({
      ...config,
      method: 'get',
      url,
    }),
  delete: <T = unknown>(url: string, config?: HttpRequestOptions) =>
    request<T>({
      ...config,
      method: 'delete',
      url,
    }),
  post: <T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestOptions<D>) =>
    requestWithBody<T, D>('post', url, data, config),
  put: <T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestOptions<D>) =>
    requestWithBody<T, D>('put', url, data, config),
  patch: <T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestOptions<D>) =>
    requestWithBody<T, D>('patch', url, data, config),
};

export { HttpApiError as ApiError };
