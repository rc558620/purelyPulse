import { describe, expect, it } from 'vitest';
import { safeNum, safeStr, dirOf, cx, formatNumber, fallbackKey, isNonEmptyArray } from '@utils/utils';

describe('utils', () => {
  it('safeNum handles various cases', () => {
    expect(safeNum(10)).toBe(10);
    expect(safeNum(undefined)).toBe(0);
    expect(safeNum(null)).toBe(0);
    expect(safeNum(NaN)).toBe(0);
    expect(safeNum(NaN, 5)).toBe(5);
  });

  it('safeStr handles various cases', () => {
    expect(safeStr('hello')).toBe('hello');
    expect(safeStr(undefined)).toBe('');
    expect(safeStr(null)).toBe('');
    expect(safeStr(null, 'default')).toBe('default');
  });

  it('cx joins classes correctly', () => {
    expect(cx('a', 'b')).toBe('a b');
    expect(cx('a', false, 'c', undefined)).toBe('a c');
  });

  it('dirOf returns correct direction', () => {
    expect(dirOf(10)).toBe('up');
    expect(dirOf(-5)).toBe('down');
    expect(dirOf(0)).toBe('flat');
  });

  it('isNonEmptyArray validates arrays', () => {
    expect(isNonEmptyArray([1])).toBe(true);
    expect(isNonEmptyArray([])).toBe(false);
    expect(isNonEmptyArray(null)).toBe(false);
    expect(isNonEmptyArray(undefined)).toBe(false);
  });

  it('formatNumber formats numbers with commas', () => {
    expect(formatNumber(1000)).toBe('1,000');
    expect(formatNumber(1000000.55)).toBe('1,000,000.55');
    expect(formatNumber('2000.99')).toBe('2,000.99');
    expect(formatNumber(null)).toBe('0');
  });

  it('fallbackKey generates unique keys', () => {
    const key1 = fallbackKey();
    const key2 = fallbackKey('test');
    expect(key1.startsWith('fallback-key-')).toBe(true);
    expect(key2.startsWith('test-')).toBe(true);
    expect(key1).not.toBe(key2);
  });
});
