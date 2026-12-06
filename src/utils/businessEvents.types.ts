// 业务埋点上报的类型定义。
//
// 与 errorReporting 的区别：错误上报关心"出没出问题"（需要堆栈、去重强），
// 埋点关心"发生了多少次"（需要聚合维度和稳定的事件名）。
// 因此这里用窄口径的属性类型，只允许可聚合的原始值。

/** 允许上报的属性值类型；null / undefined 会被丢弃 */
export type BusinessEventPropertyValue =
  | string
  | number
  | boolean
  | null
  | undefined;

/** 埋点事件负载（与后端 BusinessEventReportDto 对齐） */
export interface BusinessEventPayload {
  /** 前端生成的事件唯一 ID */
  eventId: string;
  /** 事件名 */
  name: string;
  /** 事件发生时间（ISO 字符串） */
  occurredAt: string;
  /** 事件发生页面 pathname */
  pathname: string;
  /** 当前生效会员档位，用于按档位切分漏斗 */
  planTier?: string;
  /** 事件属性 */
  properties?: Record<string, BusinessEventPropertyValue>;
  /** 前端应用上下文 */
  app?: {
    mode: string;
    release?: string;
    userAgent?: string;
  };
  /** 当前门店上下文 */
  store?: {
    id?: number;
  };
}

export interface BusinessEventReportingConfig {
  /** 总开关 */
  enabled: boolean;
  /** 上报地址；为空则不上报 */
  reportUrl: string;
  /** 同一事件（同属性）在此窗口内只上报一次，防止曝光风暴虚高漏斗 */
  dedupeWindowMs: number;
  /** 节流窗口 */
  throttleWindowMs: number;
  /** 单个节流窗口内最多上报条数 */
  maxEvents: number;
}

/** 上报入参：调用方按需提供上下文，utils 层不反向依赖业务模块 */
export interface ReportBusinessEventOptions {
  /** 事件属性 */
  properties?: Record<string, BusinessEventPropertyValue>;
  /** 当前生效会员档位 */
  planTier?: string;
  /** 当前门店 ID */
  storeId?: number;
  /**
   * 是否对同一事件去重，默认 true。
   *
   * 「曝光」类事件必须去重（否则 React 重渲染会让漏斗分子分母都虚高），
   * 「点击」类如需统计多次点击可显式关闭。
   */
  dedupe?: boolean;
}
