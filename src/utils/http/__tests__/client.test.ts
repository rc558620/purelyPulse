// http 客户端单元测试：信封解包、在途请求复用、401 刷新重试、取消静默与错误提示抑制。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import {
  ApiError,
  configureHttpClient,
  http,
  httpClient,
  isCanceledError,
  resetHttpClientRuntimeConfig,
} from '../client';
import { createKeyedInFlightRequest, createSingletonInFlightRequest } from '../inFlight';

/*
 * 用 vi.hoisted 持有 Toast 的 mock 引用，而不是静态 import UI 组件：
 * 测试 project 只编译测试文件，跨层别名路径在编辑器里会解析失败（TS2307）；
 * 而本文件只断言「是否被调用」，无需引入真实实现。
 */
const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));

vi.mock('@components/ui/feedback/Toast', () => ({ showToast }));

const createResponse = (data: unknown, status = 200): AxiosResponse<unknown> => ({
  data,
  status,
  statusText: status === 201 ? 'Created' : 'OK',
  headers: {},
  config: { headers: {} },
} as AxiosResponse<unknown>);

describe('http client envelope unwrap', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('不会把带业务 code 字段的普通对象误判成响应包裹体', async () => {
    const payload = {
      id: '1',
      name: '米线',
      category: '热食',
      code: '#234',
      price: 10,
      profit: 6,
      unit: '碗',
    };

    vi.spyOn(httpClient, 'request').mockResolvedValue(createResponse(payload, 201));

    await expect(http.post('/products', payload)).resolves.toEqual(payload);
  });

  it('标准 code + data 包裹体仍会正常解包', async () => {
    const payload = { id: '1', code: '#234' };

    vi.spyOn(httpClient, 'request').mockResolvedValue(
      createResponse({ code: 200, data: payload, message: 'ok' }),
    );

    await expect(http.get('/products/1')).resolves.toEqual(payload);
  });
});

describe('in-flight request helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('createKeyedInFlightRequest 会复用相同 key 的进行中请求', async () => {
    const requestFactory = vi.fn<(id: string) => Promise<string>>();
    let resolveRequest: ((value: string) => void) | null = null;

    requestFactory.mockImplementationOnce(
      () => new Promise<string>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    const request = createKeyedInFlightRequest(
      (id: string) => id,
      requestFactory,
    );

    const firstRequest = request('same');
    const secondRequest = request('same');

    expect(requestFactory).toHaveBeenCalledTimes(1);
    expect(secondRequest).toBe(firstRequest);

    (resolveRequest as unknown as ((value?: unknown) => void) | null)?.('done');

    await expect(firstRequest).resolves.toBe('done');
    await expect(secondRequest).resolves.toBe('done');
  });

  it('createKeyedInFlightRequest 在请求结束后允许重新发起', async () => {
    const requestFactory = vi.fn<(id: string) => Promise<string>>()
      .mockResolvedValueOnce('first')
      .mockResolvedValueOnce('second');

    const request = createKeyedInFlightRequest(
      (id: string) => id,
      requestFactory,
    );

    await expect(request('same')).resolves.toBe('first');
    await expect(request('same')).resolves.toBe('second');
    expect(requestFactory).toHaveBeenCalledTimes(2);
  });

  it('createSingletonInFlightRequest 会把并发调用收敛成一次请求', async () => {
    const requestFactory = vi.fn<() => Promise<string>>();
    let resolveRequest: ((value: string) => void) | null = null;

    requestFactory.mockImplementationOnce(
      () => new Promise<string>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    const request = createSingletonInFlightRequest(requestFactory);

    const firstRequest = request();
    const secondRequest = request();

    expect(requestFactory).toHaveBeenCalledTimes(1);
    expect(secondRequest).toBe(firstRequest);

    (resolveRequest as unknown as ((value?: unknown) => void) | null)?.('shared');

    await expect(firstRequest).resolves.toBe('shared');
    await expect(secondRequest).resolves.toBe('shared');
  });

  it('createKeyedInFlightRequest 不复用已被中断的在途请求（StrictMode 重挂载不再误报）', async () => {
    const requestFactory = vi.fn<(id: string, signal?: AbortSignal) => Promise<string>>();

    // 首个请求只在信号中断时 reject，模拟被 abort 的在途请求
    requestFactory.mockImplementationOnce(
      (_id, signal) => new Promise<string>((_, reject) => {
        signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    );
    requestFactory.mockImplementationOnce(() => Promise.resolve('second'));

    const request = createKeyedInFlightRequest<[string, AbortSignal?], string>(
      (id) => id,
      requestFactory,
      (_id, signal) => signal,
    );

    const controller = new AbortController();
    const firstRequest = request('same', controller.signal);
    // 先 abort 再立即重发：与 StrictMode 双挂载 / 同参数下拉刷新的时序一致
    controller.abort();
    const secondRequest = request('same', new AbortController().signal);

    await expect(firstRequest).rejects.toThrow();
    await expect(secondRequest).resolves.toBe('second');
    // 未复用被中断的请求，故工厂被调用两次
    expect(requestFactory).toHaveBeenCalledTimes(2);
  });
});

/** 原始 adapter：每个用例结束后还原，避免污染其它用例。 */
const originalAdapter = httpClient.defaults.adapter;

type AdapterImpl = (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;

/**
 * 用 mock adapter 替换「真正发请求」这一步，保留拦截器链路。
 * 直接 spyOn(httpClient, 'request') 会绕过响应拦截器，测不到 401 刷新与重试。
 */
const setAdapter = (impl: AdapterImpl): void => {
  httpClient.defaults.adapter = impl as unknown as typeof httpClient.defaults.adapter;
};

/** 清空运行时配置：runtimeConfig 是模块级单例，用例之间必须隔离。 */
const resetRuntimeConfig = (): void => {
  resetHttpClientRuntimeConfig();
};

const createErrorResponse = (
  config: InternalAxiosRequestConfig,
  status: number,
  data?: unknown,
): AxiosResponse =>
  ({ data, status, statusText: 'Error', headers: {}, config } as AxiosResponse);

const createHttpError = (
  config: InternalAxiosRequestConfig,
  status: number,
  code: string = AxiosError.ERR_BAD_RESPONSE,
  data?: unknown,
): AxiosError =>
  new AxiosError(
    `Request failed with status code ${status}`,
    code,
    config,
    null,
    createErrorResponse(config, status, data),
  );

const isRetryRequest = (config: InternalAxiosRequestConfig): boolean =>
  (config as InternalAxiosRequestConfig & { __isRetryRequest?: boolean }).__isRetryRequest === true;

describe('http 401 刷新与重试', () => {
  beforeEach(() => {
    showToast.mockClear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    resetRuntimeConfig();
    vi.restoreAllMocks();
  });

  it('GET 401 刷新 token 后重试，并发请求只回调一次 onTokenRefreshed', async () => {
    const onTokenRefreshed = vi.fn();
    configureHttpClient({
      getAccessToken: () => 'old-token',
      getRefreshToken: () => 'refresh-token',
      refreshAccessToken: () => Promise.resolve('new-token'),
      onTokenRefreshed,
    });

    let unauthorizedCount = 0;
    setAdapter((config) => {
      if (isRetryRequest(config)) {
        return Promise.resolve(createResponse({ code: 0, data: { ok: true } }));
      }

      unauthorizedCount += 1;
      return Promise.reject(createHttpError(config, 401, AxiosError.ERR_BAD_REQUEST));
    });

    const [first, second] = await Promise.all([http.get('/a'), http.get('/b')]);

    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
    // 两个并发请求各 401 一次，刷新后各自重试成功
    expect(unauthorizedCount).toBe(2);
    // 修复点：并发等待同一个 refreshPromise 时只回调一次，避免重复清缓存 / 广播会话变更
    expect(onTokenRefreshed).toHaveBeenCalledTimes(1);
    expect(onTokenRefreshed).toHaveBeenCalledWith('new-token');
  });

  it('POST 401 不刷新也不重试（写操作重放会重复提交）', async () => {
    const refreshAccessToken = vi.fn(() => Promise.resolve('new-token'));
    const onUnauthorized = vi.fn();
    configureHttpClient({
      getAccessToken: () => 'old-token',
      getRefreshToken: () => 'refresh-token',
      refreshAccessToken,
      onUnauthorized,
    });

    let callCount = 0;
    setAdapter((config) => {
      callCount += 1;
      return Promise.reject(createHttpError(config, 401, AxiosError.ERR_BAD_REQUEST));
    });

    await expect(http.post('/orders', { sku: '1' })).rejects.toBeInstanceOf(ApiError);

    expect(callCount).toBe(1);
    expect(refreshAccessToken).not.toHaveBeenCalled();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('并发 401 只派发一次登出（避免重复跳转与重复清会话）', async () => {
    const onUnauthorized = vi.fn();
    configureHttpClient({
      getAccessToken: () => 'old-token',
      getRefreshToken: () => 'refresh-token',
      // 刷新失败：模拟 refreshToken 也过期，所有在途请求最终都会落到 401 登出
      refreshAccessToken: () => Promise.reject(new Error('refresh expired')),
      onUnauthorized,
    });

    setAdapter((config) => {
      if (isRetryRequest(config)) {
        return Promise.resolve(createResponse({ ok: true }));
      }

      return Promise.reject(createHttpError(config, 401, AxiosError.ERR_BAD_REQUEST));
    });

    await Promise.all([
      http.get('/a').catch(() => undefined),
      http.get('/b').catch(() => undefined),
      http.get('/c').catch(() => undefined),
    ]);

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe('http 取消静默与错误提示抑制', () => {
  beforeEach(() => {
    showToast.mockClear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    resetRuntimeConfig();
    vi.restoreAllMocks();
  });

  it('请求被取消时静默：不弹 toast、不上报，仅标记 isCanceled', async () => {
    const onError = vi.fn();
    configureHttpClient({ onError });

    setAdapter((config) => Promise.reject(new AxiosError('canceled', AxiosError.ERR_CANCELED, config)));

    const error: unknown = await http.get('/list').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).isCanceled).toBe(true);
    expect((error as ApiError).kind).toBe('canceled');
    expect(isCanceledError(error)).toBe(true);
    expect(onError).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('isCanceledError 只对取消类错误返回 true', () => {
    expect(isCanceledError(new ApiError('请求已取消', { isCanceled: true }))).toBe(true);
    expect(isCanceledError(new ApiError('请求失败，请稍后重试'))).toBe(false);
    expect(isCanceledError(new Error('boom'))).toBe(false);
    expect(isCanceledError(undefined)).toBe(false);
  });

  it('suppressErrorToast 抑制全局 toast，但错误仍会上报', async () => {
    const onError = vi.fn();
    configureHttpClient({ onError });

    setAdapter((config) =>
      Promise.reject(createHttpError(config, 500, AxiosError.ERR_BAD_RESPONSE, { message: '服务异常' })));

    await expect(http.post('/orders', { sku: '1' }, { suppressErrorToast: true }))
      .rejects.toBeInstanceOf(ApiError);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(vi.mocked(onError).mock.calls[0]?.[1]).toEqual({ suppressToast: true });
  });

  it('suppressErrorToast 且未配置 onError 时不兜底弹 toast', async () => {
    setAdapter((config) =>
      Promise.reject(createHttpError(config, 500, AxiosError.ERR_BAD_RESPONSE, { message: '服务异常' })));

    await expect(http.post('/orders', { sku: '1' }, { suppressErrorToast: true }))
      .rejects.toBeInstanceOf(ApiError);

    expect(showToast).not.toHaveBeenCalled();
  });

  it('未注入 onError 时静默：client 不直接依赖 UI 层，提示由宿主注入', async () => {
    setAdapter((config) =>
      Promise.reject(createHttpError(config, 500, AxiosError.ERR_BAD_RESPONSE, { message: '服务异常' })));

    await expect(http.get('/list')).rejects.toBeInstanceOf(ApiError);

    expect(showToast).not.toHaveBeenCalled();
  });

  it('5xx 统一收口文案并标记为 server 错误分类', async () => {
    setAdapter((config) =>
      Promise.reject(createHttpError(config, 500, AxiosError.ERR_BAD_RESPONSE, {
        message: 'PrismaClientInitializationError: connection refused',
      })));

    const error: unknown = await http.get('/list').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).kind).toBe('server');
    expect((error as ApiError).message).toBe('服务异常，请稍后重试');
  });

  it('4xx 保留后端语义化文案并标记对应分类', async () => {
    setAdapter((config) =>
      Promise.reject(createHttpError(config, 404, AxiosError.ERR_BAD_REQUEST, { message: '存单不存在或已作废' })));

    const error: unknown = await http.get('/custody/1').catch((caught: unknown) => caught);

    expect((error as ApiError).kind).toBe('notFound');
    expect((error as ApiError).message).toBe('存单不存在或已作废');
  });

  it('网络中断标记为 network 分类，便于失败态选择专属视觉', async () => {
    setAdapter((config) => Promise.reject(new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)));

    const error: unknown = await http.get('/list').catch((caught: unknown) => caught);

    expect((error as ApiError).kind).toBe('network');
    expect((error as ApiError).message).toBe('网络异常，请检查网络连接');
  });
});
