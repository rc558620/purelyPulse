import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildBusinessEventFingerprint,
  buildBusinessEventPayload,
  reportBusinessEvent,
  resetBusinessEventRuntimeStateForTest,
} from '../businessEvents';

describe('businessEvents', () => {
  let sendBeaconSpy: ReturnType<typeof vi.fn>;

  const enableReporting = (overrides: Record<string, string> = {}): void => {
    vi.stubEnv('VITE_BUSINESS_EVENT_ENABLED', 'true');
    vi.stubEnv('VITE_BUSINESS_EVENT_API_PATH', '/api/business-events');
    Object.entries(overrides).forEach(([key, value]) => {
      vi.stubEnv(key, value);
    });
  };

  beforeEach(() => {
    resetBusinessEventRuntimeStateForTest();
    sendBeaconSpy = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', {
      userAgent: 'vitest-agent',
      sendBeacon: sendBeaconSpy,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    resetBusinessEventRuntimeStateForTest();
  });

  describe('buildBusinessEventFingerprint', () => {
    it('属性顺序不同但内容相同时指纹一致，避免重复上报同一行为', () => {
      const left = buildBusinessEventFingerprint('event', { a: 1, b: 'x' });
      const right = buildBusinessEventFingerprint('event', { b: 'x', a: 1 });

      expect(left).toBe(right);
    });

    it('属性不同时指纹不同，避免漏统计不同维度的事件', () => {
      const product = buildBusinessEventFingerprint('quota_blocked', {
        resource: 'product',
      });
      const space = buildBusinessEventFingerprint('quota_blocked', {
        resource: 'space',
      });

      expect(product).not.toBe(space);
    });

    it('无属性时退化为事件名', () => {
      expect(buildBusinessEventFingerprint('event')).toBe('event');
    });
  });

  describe('buildBusinessEventPayload', () => {
    it('按契约组装事件核心字段', () => {
      const payload = buildBusinessEventPayload('membership_banner_view', {
        planTier: 'free',
        storeId: 42,
        properties: { state: 'expired' },
      });

      expect(payload.name).toBe('membership_banner_view');
      expect(payload.planTier).toBe('free');
      expect(payload.store).toEqual({ id: 42 });
      expect(payload.properties).toEqual({ state: 'expired' });
      expect(payload.eventId).toMatch(/^evt_\d+_[a-z0-9]+$/);
      expect(Number.isNaN(Date.parse(payload.occurredAt))).toBe(false);
    });

    it('未提供档位与门店时不写入对应字段', () => {
      const payload = buildBusinessEventPayload('event');

      expect(payload).not.toHaveProperty('planTier');
      expect(payload).not.toHaveProperty('store');
      expect(payload).not.toHaveProperty('properties');
    });
  });

  describe('reportBusinessEvent', () => {
    it('开关关闭时不上报', () => {
      vi.stubEnv('VITE_BUSINESS_EVENT_ENABLED', 'false');
      vi.stubEnv('VITE_BUSINESS_EVENT_API_PATH', '/api/business-events');

      expect(reportBusinessEvent('event')).toBe(false);
      expect(sendBeaconSpy).not.toHaveBeenCalled();
    });

    it('上报地址被显式置为 / 时不上报（沿用 errorReporting 的禁用约定）', () => {
      enableReporting({ VITE_BUSINESS_EVENT_API_PATH: '/' });

      expect(reportBusinessEvent('event')).toBe(false);
      expect(sendBeaconSpy).not.toHaveBeenCalled();
    });

    it('开启时按契约发出一次', () => {
      enableReporting();

      expect(reportBusinessEvent('membership_banner_view', { properties: { state: 'expired' } })).toBe(true);
      expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    });

    it('同一事件同属性在去重窗口内只上报一次（防止曝光虚高）', () => {
      enableReporting();

      const first = reportBusinessEvent('membership_banner_view', {
        properties: { state: 'expired' },
      });
      const second = reportBusinessEvent('membership_banner_view', {
        properties: { state: 'expired' },
      });

      expect(first).toBe(true);
      expect(second).toBe(false);
      expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    });

    it('属性不同视为不同事件，都应上报', () => {
      enableReporting();

      reportBusinessEvent('membership_quota_blocked', { properties: { resource: 'product' } });
      reportBusinessEvent('membership_quota_blocked', { properties: { resource: 'space' } });

      expect(sendBeaconSpy).toHaveBeenCalledTimes(2);
    });

    it('显式关闭去重后可重复上报（用于统计多次点击）', () => {
      enableReporting();

      reportBusinessEvent('membership_renew_click', { dedupe: false });
      reportBusinessEvent('membership_renew_click', { dedupe: false });

      expect(sendBeaconSpy).toHaveBeenCalledTimes(2);
    });

    it('超过节流上限后停止上报，避免异常调用打爆上报通道', () => {
      enableReporting({ VITE_BUSINESS_EVENT_MAX_EVENTS: '3' });

      for (let index = 0; index < 10; index += 1) {
        reportBusinessEvent('event', { properties: { index }, dedupe: false });
      }

      expect(sendBeaconSpy).toHaveBeenCalledTimes(3);
    });

    it('空事件名不上报', () => {
      enableReporting();

      expect(reportBusinessEvent('')).toBe(false);
      expect(sendBeaconSpy).not.toHaveBeenCalled();
    });

    it('sendBeacon 不可用时降级为 fetch，不抛异常', () => {
      enableReporting();
      vi.stubGlobal('navigator', { userAgent: 'vitest-agent' });
      const fetchSpy = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('fetch', fetchSpy);

      expect(reportBusinessEvent('event')).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
  });
});
