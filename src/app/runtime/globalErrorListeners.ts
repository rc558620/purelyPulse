// 全局运行期异常监听：统一上报 window 级错误，并过滤第三方地图 SDK 噪声。
import { showToast } from '@components/ui/feedback/Toast';
import { reportGlobalError } from '@utils/errorReporting';
import { ApiError } from '@utils/http';

/** window 级异常的统一提示文案。 */
const GLOBAL_RUNTIME_ERROR_MESSAGE = '页面发生异常，请刷新页面后重试';

/** 需静默的第三方来源标识：地图 SDK 被 CSP 拦截或配额超限均不算业务异常。 */
const IGNORED_ERROR_SOURCE_KEYWORDS: readonly string[] = ['map.qq.com', 'qq.com'];

/** 腾讯地图 SDK 每日调用量上限状态码（SDK 以普通对象 reject，非 Error）。 */
const MAP_SDK_QUOTA_EXCEEDED_STATUS = 121;

type RuntimeErrorEvent = Event & Partial<Pick<ErrorEvent, 'error' | 'message' | 'filename' | 'lineno' | 'colno'>>;
type RuntimeRejectionEvent = Event & { reason?: unknown };

/** 提取 rejection reason 的可读文本：地图 SDK 可能 reject 普通对象而非 Error。 */
const resolveReasonMessage = (reason: unknown): string => {
  if (reason instanceof Error) {
    return reason.message;
  }

  if (reason && typeof reason === 'object' && 'message' in reason) {
    return String((reason as Record<string, unknown>).message ?? '');
  }

  return '';
};

/** 判断异常是否来自第三方地图 SDK。 */
const isMapSdkNoise = (errorText: string): boolean =>
  IGNORED_ERROR_SOURCE_KEYWORDS.some((keyword) => errorText.includes(keyword));

/** 判断地图 SDK 的普通对象错误是否为配额超限。 */
const isMapSdkQuotaExceeded = (reason: unknown): boolean =>
  typeof reason === 'object'
  && reason !== null
  && 'status' in reason
  && (reason as Record<string, unknown>).status === MAP_SDK_QUOTA_EXCEEDED_STATUS;

const handleWindowError = (event: RuntimeErrorEvent): void => {
  if (isMapSdkNoise(event.filename ?? '')) {
    return;
  }

  reportGlobalError(event.error, {
    source: 'window-error',
    details: {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    },
  });
  showToast({ message: GLOBAL_RUNTIME_ERROR_MESSAGE, type: 'error' });
};

const handleUnhandledRejection = (event: RuntimeRejectionEvent): void => {
  const reason = event.reason;

  if (isMapSdkNoise(resolveReasonMessage(reason)) || isMapSdkQuotaExceeded(reason)) {
    return;
  }

  reportGlobalError(reason, {
    source: 'unhandledrejection',
    details: {
      reasonType: reason instanceof Error ? reason.name : typeof reason,
    },
  });

  // http 链路的 ApiError 已由请求层统一提示，避免重复弹窗
  if (!(reason instanceof ApiError)) {
    showToast({ message: GLOBAL_RUNTIME_ERROR_MESSAGE, type: 'error' });
  }
};

/**
 * 安装 window 级异常监听（error / unhandledrejection）。
 * @returns 卸载函数，用于组件卸载时移除监听。
 */
export const installGlobalErrorListeners = (): (() => void) => {
  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  return () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  };
};
