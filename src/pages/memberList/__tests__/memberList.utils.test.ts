// 会员到期文案格式化：AGES会员与其它付费档位保持同一到期口径
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatMemberExpiry } from '../memberList.utils';

const NOW = new Date('2026-09-13T00:00:00.000Z').getTime();
const DAY_MS = 86_400_000;

describe('formatMemberExpiry', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('免费会员不展示到期文案', () => {
    expect(formatMemberExpiry(NOW + DAY_MS, 'free')).toBe('');
  });

  it('付费档位缺失到期时间时返回空串', () => {
    expect(formatMemberExpiry(null, 'annual')).toBe('');
    expect(formatMemberExpiry(undefined, 'lifetime')).toBe('');
  });

  it('AGES会员临期时与年度会员一致展示剩余天数', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);

    expect(formatMemberExpiry(NOW + 5 * DAY_MS, 'lifetime')).toBe('5 天后到期');
    expect(formatMemberExpiry(NOW + 5 * DAY_MS, 'annual')).toBe('5 天后到期');
  });

  it('AGES会员到期后与年度会员一致展示「已到期」', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);

    expect(formatMemberExpiry(NOW - DAY_MS, 'lifetime')).toBe('已到期');
    expect(formatMemberExpiry(NOW - DAY_MS, 'annual')).toBe('已到期');
  });
});
