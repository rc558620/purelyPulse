// HTTP 运行时配置：把鉴权会话与全局错误处理注入 http 与 CSV 下载链路。
import { showToast } from '@components/ui/feedback/Toast';
import { clearAuthSession, getPersistedAccessToken } from '@pages/login/shared/authSession';
import { ROUTE_PATHS } from '@router/paths';
import { reportGlobalError } from '@utils/errorReporting';
import {
  ApiError,
  configureCsvDownload,
  configureHttpClient,
  type HttpClientRuntimeConfig,
  type HttpErrorDispatchContext,
} from '@utils/http';

/** 构建 http 客户端与 CSV 下载共用的运行时配置。 */
export const buildHttpRuntimeConfig = (): HttpClientRuntimeConfig => ({
  getAccessToken: getPersistedAccessToken,
  onError: (error: ApiError, context?: HttpErrorDispatchContext): void => {
    reportGlobalError(error, {
      source: 'http',
      details: {
        statusCode: error.statusCode,
        businessCode: error.businessCode,
      },
    });

    // suppressToast：错误照常上报，但提示由调用方自行展示（如会员过期续费弹窗）
    if (context?.suppressToast) {
      return;
    }

    showToast({ message: error.message, type: 'error' });
  },
  onUnauthorized: (): void => {
    clearAuthSession();

    // 已在登录页时直接返回：避免带 redirect 参数自我循环
    if (window.location.pathname === ROUTE_PATHS.login) {
      return;
    }

    const redirectUrl = new URL(ROUTE_PATHS.login, window.location.origin);
    redirectUrl.searchParams.set('redirect', `${window.location.pathname}${window.location.search}${window.location.hash}`);
    window.location.replace(redirectUrl.toString());
  },
});

/**
 * 注入 HTTP 运行时配置。
 *
 * 常规请求与 CSV 下载共用同一份配置：
 * CSV 走原生 fetch（响应体为字节流），无法继承 axios 拦截器，需显式注入相同的鉴权与错误处理。
 */
export const configureHttpRuntime = (): void => {
  const httpRuntimeConfig = buildHttpRuntimeConfig();
  configureHttpClient(httpRuntimeConfig);
  configureCsvDownload(httpRuntimeConfig);
};
