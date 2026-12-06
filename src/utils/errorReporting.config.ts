// 全局错误上报配置：统一解析环境变量与默认策略。
import { safeNum } from './utils';
import { resolveEnvPath } from './http/config';
import type { ErrorReportingConfig } from './errorReporting.types';

const DEFAULT_ERROR_REPORT_API_PATH = '/api/client-errors';
const DEFAULT_ERROR_REPORT_ENABLED = import.meta.env.PROD;
const DEFAULT_ERROR_REPORT_SAMPLE_RATE = safeNum(1, 1);
const DEFAULT_ERROR_REPORT_DEDUPE_WINDOW_MS = safeNum(30000, 30000);
const DEFAULT_ERROR_REPORT_THROTTLE_WINDOW_MS = safeNum(60000, 60000);
const DEFAULT_ERROR_REPORT_MAX_REPORTS = safeNum(20, 20);

export const DEFAULT_ERROR_MESSAGE = '未知异常';
export const SERIALIZE_MAX_DEPTH = safeNum(3, 3);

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

const readProbabilityEnv = (value: string | undefined, fallback: number): number => {
  if (!value) {
    return fallback;
  }

  const parsedValue = Number(value);
  if (!Number.isFinite(parsedValue)) {
    return fallback;
  }

  const normalizedValue = safeNum(parsedValue, fallback);
  if (normalizedValue <= 0) {
    return 0;
  }

  if (normalizedValue >= 1) {
    return 1;
  }

  return normalizedValue;
};

export const resolveErrorReportUrl = (): string => {
  const reportUrl = resolveEnvPath(import.meta.env.VITE_ERROR_REPORT_API_PATH, DEFAULT_ERROR_REPORT_API_PATH).trim();
  return reportUrl === '/' ? '' : reportUrl;
};

export const resolveErrorReportingConfig = (): ErrorReportingConfig => ({
  enabled: readBooleanEnv(import.meta.env.VITE_ERROR_REPORT_ENABLED, DEFAULT_ERROR_REPORT_ENABLED),
  reportUrl: resolveErrorReportUrl(),
  sampleRate: readProbabilityEnv(import.meta.env.VITE_ERROR_REPORT_SAMPLE_RATE, DEFAULT_ERROR_REPORT_SAMPLE_RATE),
  dedupeWindowMs: readPositiveNumberEnv(
    import.meta.env.VITE_ERROR_REPORT_DEDUPE_WINDOW_MS,
    DEFAULT_ERROR_REPORT_DEDUPE_WINDOW_MS,
  ),
  throttleWindowMs: readPositiveNumberEnv(
    import.meta.env.VITE_ERROR_REPORT_THROTTLE_WINDOW_MS,
    DEFAULT_ERROR_REPORT_THROTTLE_WINDOW_MS,
  ),
  maxReports: readPositiveNumberEnv(import.meta.env.VITE_ERROR_REPORT_MAX_REPORTS, DEFAULT_ERROR_REPORT_MAX_REPORTS),
});
