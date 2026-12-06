// 全局错误传输层：统一处理去重、节流、采样与上报发送策略。
import { safeNum } from './utils';
import { resolveErrorReportingConfig } from './errorReporting.config';
import type { ErrorReportingConfig, GlobalErrorReportPayload } from './errorReporting.types';

const reportFingerprintCache = new Map<string, number>();
const reportTimeline: number[] = [];

const buildReportFingerprint = (payload: GlobalErrorReportPayload): string => {
  const stackHead = payload.stack?.split('\n')[0] ?? '';
  return [
    payload.source,
    payload.message,
    payload.errorName,
    String(payload.statusCode ?? ''),
    String(payload.businessCode ?? ''),
    payload.app.pathname,
    stackHead,
  ].join('|');
};

const pruneFingerprintCache = (now: number, dedupeWindowMs: number): void => {
  reportFingerprintCache.forEach((reportedAt, fingerprint) => {
    if (safeNum(now - reportedAt, 0) > dedupeWindowMs) {
      reportFingerprintCache.delete(fingerprint);
    }
  });
};

const pruneReportTimeline = (now: number, throttleWindowMs: number): void => {
  while (reportTimeline.length > 0) {
    const firstTimestamp = reportTimeline[0];
    if (firstTimestamp === undefined) {
      reportTimeline.shift();
      continue;
    }

    if (safeNum(now - firstTimestamp, 0) <= throttleWindowMs) {
      break;
    }

    reportTimeline.shift();
  }
};

const shouldPassSampling = (sampleRate: number): boolean => {
  if (sampleRate <= 0) {
    return false;
  }

  if (sampleRate >= 1) {
    return true;
  }

  return Math.random() <= sampleRate;
};

const shouldSendErrorReport = (payload: GlobalErrorReportPayload, config: ErrorReportingConfig): boolean => {
  if (!config.enabled || !config.reportUrl) {
    return false;
  }

  if (!shouldPassSampling(config.sampleRate)) {
    return false;
  }

  const now = safeNum(Date.now(), 0);
  pruneFingerprintCache(now, config.dedupeWindowMs);
  pruneReportTimeline(now, config.throttleWindowMs);

  if (reportTimeline.length >= config.maxReports) {
    return false;
  }

  const fingerprint = buildReportFingerprint(payload);
  const lastReportedAt = reportFingerprintCache.get(fingerprint);
  if (lastReportedAt !== undefined && safeNum(now - lastReportedAt, 0) <= config.dedupeWindowMs) {
    return false;
  }

  reportFingerprintCache.set(fingerprint, now);
  reportTimeline.push(now);
  return true;
};

const sendErrorReportByBeacon = (reportUrl: string, payload: GlobalErrorReportPayload): boolean => {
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

const sendErrorReportByFetch = (reportUrl: string, payload: GlobalErrorReportPayload): void => {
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

export const sendErrorReport = (payload: GlobalErrorReportPayload): boolean => {
  const config = resolveErrorReportingConfig();
  if (!shouldSendErrorReport(payload, config)) {
    return false;
  }

  if (sendErrorReportByBeacon(config.reportUrl, payload)) {
    return true;
  }

  sendErrorReportByFetch(config.reportUrl, payload);
  return true;
};

export const resetErrorReportingRuntimeStateForTest = (): void => {
  reportFingerprintCache.clear();
  reportTimeline.length = 0;
};
