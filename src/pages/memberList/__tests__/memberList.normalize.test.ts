// 积分流水来源归一：签到来源不得被误归类为管理员调整
import { describe, expect, it } from 'vitest';
import { normalizeMemberLevel, normalizePointsSource } from '../memberList.normalize';

describe('normalizeMemberLevel – AGES / 历史永久别名', () => {
  it('lifetime / ages / permanent 均归一为 lifetime 档位', () => {
    expect(normalizeMemberLevel('lifetime')).toBe('lifetime');
    expect(normalizeMemberLevel('ages')).toBe('lifetime');
    expect(normalizeMemberLevel('AGES')).toBe('lifetime');
    expect(normalizeMemberLevel('permanent')).toBe('lifetime');
  });
});

describe('normalizePointsSource – 每日签到来源', () => {
  it('check_in / checkin 归一为 check_in，避免列表显示「管理员调整」', () => {
    expect(normalizePointsSource('check_in')).toBe('check_in');
    expect(normalizePointsSource('checkin')).toBe('check_in');
  });

  it('未知来源仍按既有口径回落 admin_adjust', () => {
    expect(normalizePointsSource('unknown_source')).toBe('admin_adjust');
  });
});
