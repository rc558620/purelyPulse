// 全局错误上报服务测试：覆盖上下文拼装、环境开关、去重节流与传输回退逻辑。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockUserStore,
} = vi.hoisted(() => ({
  mockUserStore: {
    getState: vi.fn(),
  },
}));

vi.mock('@stores', () => ({
  DEFAULT_USER_INFO: {
    name: '张三',
    phone: '138****8888',
    avatar: '',
    verified: false,
    storeName: '',
  },
  useUserStore: mockUserStore,
}));

import {
  buildGlobalErrorReportPayload,
  reportGlobalError,
  resetErrorReportingRuntimeStateForTest,
  resolveErrorReportingConfig,
} from '../errorReporting';

describe('errorReporting', () => {
  const originalSendBeacon = navigator.sendBeacon;
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    resetErrorReportingRuntimeStateForTest();
    mockUserStore.getState.mockReturnValue({
      userInfo: {
        name: 'Forest',
        phone: '13800001111',
        avatar: '',
        verified: true,
        storeName: '纯利咖啡',
      },
    });
    window.history.pushState({}, '', '/profit-detail?tab=trend#top');
  });

  afterEach(() => {
    navigator.sendBeacon = originalSendBeacon;
    global.fetch = originalFetch;
  });

  it('会构造带用户、门店与路由上下文的结构化错误负载', () => {
    const payload = buildGlobalErrorReportPayload(new Error('boom payload'), {
      source: 'window-error',
      details: {
        filename: '/src/App.tsx',
        nested: {
          step: 'boot',
        },
      },
    });

    expect(payload.source).toBe('window-error');
    expect(payload.message).toBe('boom payload');
    expect(payload.app.pathname).toBe('/profit-detail');
    expect(payload.app.search).toBe('?tab=trend');
    expect(payload.app.hash).toBe('#top');
    expect(payload.user).toEqual({
      name: 'Forest',
      phone: '13800001111',
      verified: true,
    });
    expect(payload.store).toEqual({
      storeName: '纯利咖啡',
    });
    expect(payload.details).toEqual({
      filename: '/src/App.tsx',
      nested: {
        step: 'boot',
      },
    });
  });

  it('测试环境默认关闭上报，只保留结构化日志', () => {
    vi.stubEnv('VITE_ERROR_REPORT_API_PATH', '/api/client-errors');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sendBeaconSpy = vi.fn<typeof navigator.sendBeacon>(() => true);
    const fetchSpy = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    navigator.sendBeacon = sendBeaconSpy;
    global.fetch = fetchSpy;

    const payload = reportGlobalError(new Error('disabled by default'), {
      source: 'http',
    });

    expect(sendBeaconSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith('[GlobalError:http]', expect.anything(), payload);
  });

  it('显式开启后会优先使用 sendBeacon 上报', () => {
    vi.stubEnv('VITE_ERROR_REPORT_ENABLED', 'true');
    vi.stubEnv('VITE_ERROR_REPORT_API_PATH', '/api/client-errors');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sendBeaconSpy = vi.fn<typeof navigator.sendBeacon>(() => true);
    navigator.sendBeacon = sendBeaconSpy;

    const payload = reportGlobalError(new Error('beacon error'), {
      source: 'http',
      details: {
        statusCode: 500,
      },
    });

    expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    expect(sendBeaconSpy.mock.calls[0]?.[0]).toBe('/api/client-errors');
    expect(sendBeaconSpy.mock.calls[0]?.[1]).toBeInstanceOf(Blob);
    expect(consoleErrorSpy).toHaveBeenCalledWith('[GlobalError:http]', expect.anything(), payload);
  });

  it('sendBeacon 不可用时会回退到 fetch keepalive 上报', () => {
    vi.stubEnv('VITE_ERROR_REPORT_ENABLED', 'true');
    vi.stubEnv('VITE_ERROR_REPORT_API_PATH', '/api/client-errors');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchSpy = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    global.fetch = fetchSpy;
    navigator.sendBeacon = undefined as unknown as typeof navigator.sendBeacon;

    reportGlobalError(new Error('fetch fallback error'), {
      source: 'unhandledrejection',
      details: {
        reasonType: 'Error',
      },
    });

    expect(fetchSpy).toHaveBeenCalledWith('/api/client-errors', expect.objectContaining({
      method: 'POST',
      keepalive: true,
    }));
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('同一错误在去重窗口内只会上报一次', () => {
    vi.stubEnv('VITE_ERROR_REPORT_ENABLED', 'true');
    vi.stubEnv('VITE_ERROR_REPORT_API_PATH', '/api/client-errors');
    vi.stubEnv('VITE_ERROR_REPORT_DEDUPE_WINDOW_MS', '30000');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sendBeaconSpy = vi.fn<typeof navigator.sendBeacon>(() => true);
    navigator.sendBeacon = sendBeaconSpy;

    reportGlobalError(new Error('duplicated error'), { source: 'window-error' });
    reportGlobalError(new Error('duplicated error'), { source: 'window-error' });

    expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(2);
  });

  it('超过节流阈值后会抑制当前窗口内的后续错误上报', () => {
    vi.stubEnv('VITE_ERROR_REPORT_ENABLED', 'true');
    vi.stubEnv('VITE_ERROR_REPORT_API_PATH', '/api/client-errors');
    vi.stubEnv('VITE_ERROR_REPORT_MAX_REPORTS', '1');
    vi.stubEnv('VITE_ERROR_REPORT_THROTTLE_WINDOW_MS', '60000');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sendBeaconSpy = vi.fn<typeof navigator.sendBeacon>(() => true);
    navigator.sendBeacon = sendBeaconSpy;

    reportGlobalError(new Error('first throttled error'), { source: 'http' });
    reportGlobalError(new Error('second throttled error'), { source: 'react-render' });

    expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(2);
  });

  it('未显式配置时默认会回落到真实后端错误上报接口', () => {
    expect(resolveErrorReportingConfig().reportUrl).toBe('/api/client-errors');
  });

  it('会对 URL 中包含的敏感参数做脱敏处理', () => {
    window.history.pushState({}, '', '/login?token=secret123&redirect=/home#section');

    const payload = buildGlobalErrorReportPayload(new Error('sensitive url'), {
      source: 'http',
    });

    expect(payload.app.search).toContain('token=[REDACTED]');
    expect(payload.app.search).not.toContain('secret123');
    expect(payload.app.search).toContain('redirect=/home');
    expect(payload.app.url).toContain('token=[REDACTED]');
    expect(payload.app.url).not.toContain('secret123');
    expect(payload.app.hash).toBe('#section');
  });

  it('URL 中无敏感参数时 search 保持原样', () => {
    // beforeEach 已设置为 /profit-detail?tab=trend#top，tab 不是敏感参数
    const payload = buildGlobalErrorReportPayload(new Error('safe url'), {
      source: 'window-error',
    });

    expect(payload.app.search).toBe('?tab=trend');
  });

  it('URL 中包含 access_token 和 password 时均做脱敏', () => {
    window.history.pushState({}, '', '/api?access_token=abc&password=pass123&tab=1');

    const payload = buildGlobalErrorReportPayload(new Error('multi sensitive'), {
      source: 'http',
    });

    expect(payload.app.search).toContain('access_token=[REDACTED]');
    expect(payload.app.search).toContain('password=[REDACTED]');
    expect(payload.app.search).toContain('tab=1');
    expect(payload.app.search).not.toContain('abc');
    expect(payload.app.search).not.toContain('pass123');
  });

  it('可通过环境变量调整启用状态、采样率与节流配置', () => {
    vi.stubEnv('VITE_ERROR_REPORT_ENABLED', 'true');
    vi.stubEnv('VITE_ERROR_REPORT_SAMPLE_RATE', '0.25');
    vi.stubEnv('VITE_ERROR_REPORT_DEDUPE_WINDOW_MS', '12000');
    vi.stubEnv('VITE_ERROR_REPORT_THROTTLE_WINDOW_MS', '45000');
    vi.stubEnv('VITE_ERROR_REPORT_MAX_REPORTS', '8');
    vi.stubEnv('VITE_ERROR_REPORT_API_PATH', '/api/custom-errors');

    expect(resolveErrorReportingConfig()).toEqual({
      enabled: true,
      reportUrl: '/api/custom-errors',
      sampleRate: 0.25,
      dedupeWindowMs: 12000,
      throttleWindowMs: 45000,
      maxReports: 8,
    });
  });
});
