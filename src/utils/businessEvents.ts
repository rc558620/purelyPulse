// 业务埋点上报：统一处理上下文组装、去重、节流与发送策略。
//
// 设计取舍：
// 1. **绝不打扰用户**：任何失败都静默吞掉，埋点不能影响业务流程（对比错误上报会 console.error）；
// 2. **不反向依赖业务模块**：档位、门店等上下文由调用方传入，utils 层保持纯净，
//    这样 member 域的埋点封装可以随便改而不影响这里；
// 3. **曝光必须去重**：React 重渲染会重复触发 useEffect，不去重会让漏斗分子分母同时虚高。
import { safeNum } from './utils';
import { resolveBusinessEventReportingConfig } from './businessEvents.config';
import type {
  BusinessEventPayload,
  BusinessEventReportingConfig,
  BusinessEventPropertyValue,
  ReportBusinessEventOptions,
} from './businessEvents.types';

export type {
  BusinessEventPayload,
  BusinessEventReportingConfig,
  BusinessEventPropertyValue,
  ReportBusinessEventOptions,
} from './businessEvents.types';

/** 去重指纹缓存：fingerprint → 上次上报时间 */
const eventFingerprintCache = new Map<string, number>();
/** 节流时间线 */
const eventTimeline: number[] = [];

/** 生成事件唯一 ID */
const buildEventId = (): string =>
  `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

/**
 * 构建去重指纹。
 *
 * 只取「事件名 + 属性」而不含时间：同一页面同一事件重复上报应被折叠，
 * 但属性不同（例如不同 resource）必须算作不同事件，否则会漏统计。
 */
export const buildBusinessEventFingerprint = (
  name: string,
  properties?: Record<string, BusinessEventPropertyValue>,
): string => {
  if (!properties) {
    return name;
  }

  const normalizedEntries = Object.entries(properties)
    .filter(([, value]) => value !== null && value !== undefined)
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');

  return normalizedEntries ? `${name}|${normalizedEntries}` : name;
};

const pruneFingerprintCache = (now: number, dedupeWindowMs: number): void => {
  eventFingerprintCache.forEach((reportedAt, fingerprint) => {
    if (safeNum(now - reportedAt, 0) > dedupeWindowMs) {
      eventFingerprintCache.delete(fingerprint);
    }
  });
};

const pruneEventTimeline = (now: number, throttleWindowMs: number): void => {
  while (eventTimeline.length > 0) {
    const firstTimestamp = eventTimeline[0];
    if (firstTimestamp === undefined) {
      eventTimeline.shift();
      continue;
    }

    if (safeNum(now - firstTimestamp, 0) <= throttleWindowMs) {
      break;
    }

    eventTimeline.shift();
  }
};

/**
 * 判断是否应当上报，并在通过时占用配额。
 *
 * 顺带做了节流：即便被恶意循环调用，也不会打爆自己的上报通道。
 */
const shouldSendBusinessEvent = (
  fingerprint: string,
  options: { dedupe: boolean },
  config: BusinessEventReportingConfig,
): boolean => {
  if (!config.enabled || !config.reportUrl) {
    return false;
  }

  const now = safeNum(Date.now(), 0);
  pruneFingerprintCache(now, config.dedupeWindowMs);
  pruneEventTimeline(now, config.throttleWindowMs);

  if (eventTimeline.length >= config.maxEvents) {
    return false;
  }

  if (options.dedupe) {
    const lastReportedAt = eventFingerprintCache.get(fingerprint);
    if (
      lastReportedAt !== undefined
      && safeNum(now - lastReportedAt, 0) <= config.dedupeWindowMs
    ) {
      return false;
    }

    eventFingerprintCache.set(fingerprint, now);
  }

  eventTimeline.push(now);
  return true;
};

/** 组装上报负载 */
export const buildBusinessEventPayload = (
  name: string,
  options: ReportBusinessEventOptions = {},
): BusinessEventPayload => {
  const payload: BusinessEventPayload = {
    eventId: buildEventId(),
    name,
    occurredAt: new Date().toISOString(),
    pathname: typeof window !== 'undefined' ? window.location.pathname : '',
    app: {
      mode: import.meta.env.MODE,
      release: import.meta.env.VITE_APP_VERSION || undefined,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    },
  };

  if (options.properties) {
    payload.properties = options.properties;
  }

  if (options.planTier) {
    payload.planTier = options.planTier;
  }

  if (typeof options.storeId === 'number' && Number.isFinite(options.storeId)) {
    payload.store = { id: options.storeId };
  }

  return payload;
};

const sendByBeacon = (reportUrl: string, payload: BusinessEventPayload): boolean => {
  if (
    typeof navigator === 'undefined'
    || typeof navigator.sendBeacon !== 'function'
    || typeof Blob === 'undefined'
  ) {
    return false;
  }

  try {
    return navigator.sendBeacon(
      reportUrl,
      new Blob([JSON.stringify(payload)], { type: 'application/json' }),
    );
  } catch {
    return false;
  }
};

const sendByFetch = (reportUrl: string, payload: BusinessEventPayload): void => {
  if (typeof fetch !== 'function') {
    return;
  }

  void fetch(reportUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined);
};

/**
 * 上报一个业务埋点事件。
 *
 * @returns 是否真实发出（便于测试与排查，业务方无需关心）
 */
export const reportBusinessEvent = (
  name: string,
  options: ReportBusinessEventOptions = {},
): boolean => {
  if (!name) {
    return false;
  }

  const config = resolveBusinessEventReportingConfig();
  const fingerprint = buildBusinessEventFingerprint(name, options.properties);
  const dedupe = options.dedupe ?? true;

  if (!shouldSendBusinessEvent(fingerprint, { dedupe }, config)) {
    return false;
  }

  const payload = buildBusinessEventPayload(name, options);

  if (sendByBeacon(config.reportUrl, payload)) {
    return true;
  }

  sendByFetch(config.reportUrl, payload);
  return true;
};

/** 重置运行时状态（仅测试使用） */
export const resetBusinessEventRuntimeStateForTest = (): void => {
  eventFingerprintCache.clear();
  eventTimeline.length = 0;
};
