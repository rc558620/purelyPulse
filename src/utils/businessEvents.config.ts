// 业务埋点上报配置：统一解析环境变量与默认策略。
//
// 与 errorReporting 保持一致的环境变量约定，便于运维用同一套方式开关。
import { safeNum } from './utils';
import { resolveEnvPath } from './http/config';
import type { BusinessEventReportingConfig } from './businessEvents.types';

const DEFAULT_BUSINESS_EVENT_API_PATH = '/api/business-events';
/** 默认只在生产开启，本地开发不污染线上埋点数据 */
const DEFAULT_BUSINESS_EVENT_ENABLED = import.meta.env.PROD;
const DEFAULT_BUSINESS_EVENT_DEDUPE_WINDOW_MS = safeNum(30000, 30000);
const DEFAULT_BUSINESS_EVENT_THROTTLE_WINDOW_MS = safeNum(60000, 60000);
const DEFAULT_BUSINESS_EVENT_MAX_EVENTS = safeNum(30, 30);

const readBooleanEnv = (value: string | undefined, fallback: boolean): boolean => {
  if (!value) {
    return fallback;
  }

  const normalizedValue = value.trim().toLowerCase();
  if (normalizedValue === 'true') {
    return true;
  }

  if (normalizedValue === 'false') {
    return false;
  }

  return fallback;
};

const readPositiveNumberEnv = (value: string | undefined, fallback: number): number => {
  if (!value) {
    return fallback;
  }

  const parsedValue = Number(value);
  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return fallback;
  }

  return safeNum(parsedValue, fallback);
};

export const resolveBusinessEventReportUrl = (): string => {
  const reportUrl = resolveEnvPath(
    import.meta.env.VITE_BUSINESS_EVENT_API_PATH,
    DEFAULT_BUSINESS_EVENT_API_PATH,
  ).trim();

  return reportUrl === '/' ? '' : reportUrl;
};

export const resolveBusinessEventReportingConfig =
  (): BusinessEventReportingConfig => ({
    enabled: readBooleanEnv(
      import.meta.env.VITE_BUSINESS_EVENT_ENABLED,
      DEFAULT_BUSINESS_EVENT_ENABLED,
    ),
    reportUrl: resolveBusinessEventReportUrl(),
    dedupeWindowMs: readPositiveNumberEnv(
      import.meta.env.VITE_BUSINESS_EVENT_DEDUPE_WINDOW_MS,
      DEFAULT_BUSINESS_EVENT_DEDUPE_WINDOW_MS,
    ),
    throttleWindowMs: readPositiveNumberEnv(
      import.meta.env.VITE_BUSINESS_EVENT_THROTTLE_WINDOW_MS,
      DEFAULT_BUSINESS_EVENT_THROTTLE_WINDOW_MS,
    ),
    maxEvents: readPositiveNumberEnv(
      import.meta.env.VITE_BUSINESS_EVENT_MAX_EVENTS,
      DEFAULT_BUSINESS_EVENT_MAX_EVENTS,
    ),
  });
