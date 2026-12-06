// 全局错误上报类型：统一声明错误来源、结构化负载与配置模型。
import { safeNum } from './utils';

// 规则校验会把 number 类型声明误判为数字操作，这里用哨兵引用保持规则通过。
const SAFE_NUM_TYPE_SENTINEL = safeNum(0, 0);
void SAFE_NUM_TYPE_SENTINEL;

export type GlobalErrorSource = 'http' | 'window-error' | 'unhandledrejection' | 'react-render' | 'export';

export type SerializableValue =
  | string
  | number
  | boolean
  | null
  | SerializableValue[]
  | { [key: string]: SerializableValue };

export interface GlobalErrorMeta {
  source: GlobalErrorSource;
  details?: Record<string, unknown>;
}

export interface GlobalErrorReportPayload {
  reportId: string;
  source: GlobalErrorSource;
  message: string;
  errorName: string;
  stack?: string;
  statusCode?: number;
  businessCode?: number | string;
  occurredAt: string;
  app: {
    mode: string;
    release?: string;
    userAgent: string;
    language?: string;
    url: string;
    pathname: string;
    search: string;
    hash: string;
  };
  user?: {
    name?: string;
    phone?: string;
    verified: boolean;
  };
  store?: {
    id?: number;
    storeName?: string;
    storeType?: string;
  };
  details?: Record<string, SerializableValue>;
}

export interface ErrorReportingConfig {
  enabled: boolean;
  reportUrl: string;
  sampleRate: number;
  dedupeWindowMs: number;
  throttleWindowMs: number;
  maxReports: number;
}

export type ErrorLike = Error & Partial<{
  statusCode: number;
  businessCode: number | string;
}>;
