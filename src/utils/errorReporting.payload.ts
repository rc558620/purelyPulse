// 全局错误负载构建：统一序列化上下文并生成结构化错误数据。
import { DEFAULT_USER_INFO, useUserStore } from '@stores';
import { safeNum } from './utils';
import { DEFAULT_ERROR_MESSAGE, SERIALIZE_MAX_DEPTH } from './errorReporting.config';
import type {
  ErrorLike,
  GlobalErrorMeta,
  GlobalErrorReportPayload,
  SerializableValue,
} from './errorReporting.types';

const isPlainObject = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const createReportId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `err_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const normalizeString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmedValue = value.trim();
  return trimmedValue || undefined;
};

const toSerializableValue = (value: unknown, depth = 0): SerializableValue => {
  const currentDepth = safeNum(depth, 0);
  const nextDepth = safeNum(currentDepth + 1, currentDepth + 1);

  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack ?? null,
    };
  }

  if (Array.isArray(value)) {
    if (currentDepth >= SERIALIZE_MAX_DEPTH) {
      return value.map((item) => String(item));
    }

    return value.map((item) => toSerializableValue(item, nextDepth));
  }

  if (isPlainObject(value)) {
    if (currentDepth >= SERIALIZE_MAX_DEPTH) {
      return Object.fromEntries(
        Object.keys(value).map((key) => [key, String(value[key])]),
      );
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, currentValue]) => [key, toSerializableValue(currentValue, nextDepth)]),
    );
  }

  return String(value);
};

const toSerializableDetails = (details?: Record<string, unknown>): Record<string, SerializableValue> | undefined => {
  if (!details) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(details).map(([key, value]) => [key, toSerializableValue(value)]),
  );
};

const resolveErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }

  return DEFAULT_ERROR_MESSAGE;
};

const resolveErrorLike = (error: unknown): ErrorLike | null => (
  error instanceof Error ? error as ErrorLike : null
);

/**
 * 需要从错误上报 URL 中脱敏移除的参数名（不区分大小写）。
 * 这些参数可能包含 token、密码等敏感信息，不应明文出现在上报负载中。
 */
const SENSITIVE_URL_PARAM_NAMES = new Set([
  'token', 'access_token', 'refresh_token', 'password', 'secret',
  'api_key', 'apikey', 'auth', 'credential',
]);

/**
 * 对 URL search 参数做脱敏处理。
 *
 * 遍历 search 参数，若参数名命中敏感名单，则将值替换为 [REDACTED]；
 * 非敏感参数原样保留，以便错误上报时仍可用于排查路径问题。
 */
const sanitizeUrlSearch = (search: string): string => {
  if (!search || search === '?') {
    return search;
  }

  const params = new URLSearchParams(search);
  let redacted = false;

  for (const key of params.keys()) {
    if (SENSITIVE_URL_PARAM_NAMES.has(key.toLowerCase())) {
      params.set(key, '[REDACTED]');
      redacted = true;
    }
  }

  if (!redacted) {
    return search;
  }

  // URLSearchParams.toString() 会对 [] 编码为 %5B %5D，
  // 手动 decode 使脱敏标记在日志中可读。
  return `?${decodeURIComponent(params.toString())}`;
};

const readUserContext = (): GlobalErrorReportPayload['user'] | undefined => {
  const userInfo = useUserStore.getState().userInfo;
  const hasUserContext = (
    userInfo.name !== DEFAULT_USER_INFO.name
    || userInfo.phone !== DEFAULT_USER_INFO.phone
    || userInfo.avatar !== DEFAULT_USER_INFO.avatar
    || userInfo.verified !== DEFAULT_USER_INFO.verified
  );

  if (!hasUserContext) {
    return undefined;
  }

  return {
    name: normalizeString(userInfo.name),
    phone: normalizeString(userInfo.phone),
    verified: userInfo.verified,
  };
};

const readStoreContext = (): GlobalErrorReportPayload['store'] | undefined => {
  // purelyPulse 只维护用户态中的门店展示名，没有独立门店信息 Store
  const storeName = normalizeString(useUserStore.getState().userInfo.storeName);
  if (!storeName) {
    return undefined;
  }

  return { storeName };
};

export const buildGlobalErrorReportPayload = (
  error: unknown,
  meta: GlobalErrorMeta,
): GlobalErrorReportPayload => {
  const errorLike = resolveErrorLike(error);

  return {
    reportId: createReportId(),
    source: meta.source,
    message: resolveErrorMessage(error),
    errorName: errorLike?.name ?? typeof error,
    stack: normalizeString(errorLike?.stack),
    statusCode: errorLike?.statusCode,
    businessCode: errorLike?.businessCode,
    occurredAt: new Date().toISOString(),
    app: {
      mode: import.meta.env.MODE,
      release: normalizeString(import.meta.env.VITE_APP_VERSION),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      language: typeof navigator !== 'undefined' ? normalizeString(navigator.language) : undefined,
      url: typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}${sanitizeUrlSearch(window.location.search)}${window.location.hash}`
        : '',
      pathname: typeof window !== 'undefined' ? window.location.pathname : '',
      search: typeof window !== 'undefined' ? sanitizeUrlSearch(window.location.search) : '',
      hash: typeof window !== 'undefined' ? window.location.hash : '',
    },
    user: readUserContext(),
    store: readStoreContext(),
    details: toSerializableDetails(meta.details),
  };
};
