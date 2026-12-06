// 全局错误上报服务：统一编排结构化负载构建、日志输出与上报发送。
import { resolveErrorReportUrl, resolveErrorReportingConfig } from './errorReporting.config';
import { buildGlobalErrorReportPayload } from './errorReporting.payload';
import { resetErrorReportingRuntimeStateForTest, sendErrorReport } from './errorReporting.transport';
import type {
  GlobalErrorMeta,
  GlobalErrorReportPayload,
} from './errorReporting.types';

export type {
  ErrorReportingConfig,
  GlobalErrorMeta,
  GlobalErrorReportPayload,
  GlobalErrorSource,
  SerializableValue,
} from './errorReporting.types';

export {
  buildGlobalErrorReportPayload,
  resetErrorReportingRuntimeStateForTest,
  resolveErrorReportUrl,
  resolveErrorReportingConfig,
};

export const reportGlobalError = (
  error: unknown,
  meta: GlobalErrorMeta,
): GlobalErrorReportPayload => {
  const payload = buildGlobalErrorReportPayload(error, meta);

  console.error(`[GlobalError:${meta.source}]`, error, payload);
  sendErrorReport(payload);

  return payload;
};
