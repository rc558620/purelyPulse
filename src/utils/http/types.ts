import type { AxiosError, AxiosRequestConfig, AxiosResponse, Method } from 'axios';
import { resolveHttpErrorKind, type HttpErrorKind } from './errors';

export interface HttpBusinessEnvelope<T> {
  code?: number | string;
  message?: string;
  msg?: string;
  success?: boolean;
  data?: T;
}

/** 全局错误派发上下文：控制「是否弹全局提示」，不影响错误上报。 */
export interface HttpErrorDispatchContext {
  /** 为 true 时不弹全局 toast（错误仍会上报），提示由调用方自行展示。 */
  suppressToast?: boolean;
}

export interface HttpClientRuntimeConfig {
  getAccessToken?: () => string | null | undefined;
  getRefreshToken?: () => string | null | undefined;
  /** 登录态失效派发（清会话 + 跳登录）。同一轮失效只会派发一次，避免并发 401 重复跳转。 */
  onUnauthorized?: (error: ApiError) => void;
  /**
   * 全局错误派发：错误上报与提示的唯一出口。
   * 未注入时错误静默（client 不直接依赖 UI 层），宿主必须在应用启动前注入。
   */
  onError?: (error: ApiError, context?: HttpErrorDispatchContext) => void;
  /** 刷新 token 的异步函数，返回新的 access_token。失败时抛出异常。 */
  refreshAccessToken?: (refreshToken: string) => Promise<string>;
  /** 刷新成功后更新 access_token 的回调。 */
  onTokenRefreshed?: (newAccessToken: string) => void;
}

export interface HttpRequestConfig<D = unknown> extends AxiosRequestConfig<D> {
  skipAuth?: boolean;
  /**
   * 只跳过「全局错误提示与上报」。
   * 不影响 401 登出跳转——登录态失效必须收敛到统一入口；
   * 若该请求的 401 也不应登出，需同时声明 {@link HttpRequestConfig.skipUnauthorizedHandler}。
   */
  skipGlobalErrorHandler?: boolean;
  skipUnauthorizedHandler?: boolean;
  /**
   * 跳过 401 时的 token 自动刷新与请求重试。
   * 适用于「401 代表业务错误、而非登录态失效」的接口（如改密时"当前密码错误"返回 401），
   * 避免无意义的刷新 + 重复提交：重复消耗接口限流配额，且刷新后的
   * persistAccessToken 会重建鉴权缓存并广播会话变更事件。
   */
  skipTokenRefresh?: boolean;
  errorMessage?: string;
  /**
   * 内部标记：是否为 token 刷新后的重试请求。
   * 用于防止无限重试循环。
   */
  __isRetryRequest?: boolean;
  /**
   * 跳过业务信封解包逻辑，直接将响应体作为返回值。
   * 适用于后端返回体中包含非状态码语义的 `code` 字段（如验证码）
   * 导致被误判为业务错误信封的情况。
   */
  skipBusinessEnvelopeUnwrap?: boolean;
  /**
   * 抑制错误 Toast 弹出。用于后台静默请求或调用方自行处理错误展示的场景。
   */
  suppressErrorToast?: boolean;
}

export interface HttpRequestOptions<D = unknown> extends Omit<HttpRequestConfig<D>, 'url' | 'method' | 'data' | 'params'> {
  data?: D;
  params?: HttpRequestConfig<D>['params'];
}

export interface HttpErrorContext {
  config?: HttpRequestConfig;
  response?: AxiosResponse;
  axiosError?: AxiosError;
}

export class ApiError extends Error {
  readonly statusCode?: number;
  readonly businessCode?: number | string;
  readonly response?: AxiosResponse;
  readonly cause?: unknown;
  /** 请求被主动取消（组件卸载 / 筛选切换 abort）：非故障，不提示不上报。 */
  readonly isCanceled?: boolean;
  /** 错误语义分类：UI 依据该类型选择文案与视觉，页面不再判断 statusCode。 */
  readonly kind: HttpErrorKind;

  constructor(message: string, options: {
    statusCode?: number;
    businessCode?: number | string;
    response?: AxiosResponse;
    cause?: unknown;
    isCanceled?: boolean;
    kind?: HttpErrorKind;
  } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = options.statusCode;
    this.businessCode = options.businessCode;
    this.response = options.response;
    this.cause = options.cause;
    this.isCanceled = options.isCanceled;
    this.kind = options.kind ?? resolveHttpErrorKind({
      statusCode: options.statusCode,
      businessCode: options.businessCode,
      isCanceled: options.isCanceled,
    });
  }
}

export interface HttpClientContract {
  request<T = unknown, D = unknown>(config: HttpRequestConfig<D>): Promise<T>;
  get<T = unknown>(url: string, config?: HttpRequestOptions): Promise<T>;
  delete<T = unknown>(url: string, config?: HttpRequestOptions): Promise<T>;
  post<T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestOptions<D>): Promise<T>;
  put<T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestOptions<D>): Promise<T>;
  patch<T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestOptions<D>): Promise<T>;
}

export type HttpMethodWithBody = Extract<Method, 'post' | 'put' | 'patch'>;
