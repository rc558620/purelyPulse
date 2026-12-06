// 游标分页工具单元测试：游标归一化、hasMore 恒等式、翻页去重、游标失效识别。
import { describe, it, expect } from 'vitest';
import { ApiError } from '@utils/http';
import {
  isInvalidCursorError,
  mergeCursorPageItems,
  normalizeCursor,
  resolveCursorPageState,
} from '../cursorPagination';

describe('normalizeCursor', () => {
  it('保留非空字符串并去除首尾空白（不解析游标内容）', () => {
    expect(normalizeCursor('  v1:abc  ')).toBe('v1:abc');
  });

  it('null / undefined / 空串 / 非字符串一律视为没有游标', () => {
    expect(normalizeCursor(null)).toBeUndefined();
    expect(normalizeCursor(undefined)).toBeUndefined();
    expect(normalizeCursor('   ')).toBeUndefined();
    expect(normalizeCursor(123)).toBeUndefined();
    expect(normalizeCursor({ cursor: 'v1' })).toBeUndefined();
  });
});

describe('resolveCursorPageState', () => {
  it('正常翻页：hasMore 为真且带游标', () => {
    expect(resolveCursorPageState({ hasMore: true, nextCursor: 'v1:page-2' })).toEqual({
      hasMore: true,
      nextCursor: 'v1:page-2',
    });
  });

  it('末页：hasMore 为假且 nextCursor 为 null', () => {
    expect(resolveCursorPageState({ hasMore: false, nextCursor: null })).toEqual({ hasMore: false });
  });

  it('后端未返回 hasMore 时由 nextCursor 推导', () => {
    expect(resolveCursorPageState({ nextCursor: 'v1:page-2' })).toEqual({
      hasMore: true,
      nextCursor: 'v1:page-2',
    });
    expect(resolveCursorPageState({})).toEqual({ hasMore: false });
  });

  it('hasMore 与 nextCursor 冲突时以「无下一页」收口，避免空游标空转', () => {
    expect(resolveCursorPageState({ hasMore: true, nextCursor: null })).toEqual({ hasMore: false });
    expect(resolveCursorPageState({ hasMore: true, nextCursor: '  ' })).toEqual({ hasMore: false });
  });

  it('空响应归一为已到底', () => {
    expect(resolveCursorPageState(null)).toEqual({ hasMore: false });
    expect(resolveCursorPageState(undefined)).toEqual({ hasMore: false });
  });
});

describe('mergeCursorPageItems', () => {
  const resolveKey = (item: { id: string }): string => item.id;

  it('追加新页并保留服务端顺序', () => {
    const merged = mergeCursorPageItems(
      [{ id: '1' }, { id: '2' }],
      [{ id: '3' }, { id: '4' }],
      resolveKey,
    );

    expect(merged.map((item) => item.id)).toEqual(['1', '2', '3', '4']);
  });

  it('按业务主键去重：重叠页不会重复渲染同一条记录', () => {
    const merged = mergeCursorPageItems(
      [{ id: '1' }, { id: '2' }],
      [{ id: '2' }, { id: '3' }],
      resolveKey,
    );

    expect(merged.map((item) => item.id)).toEqual(['1', '2', '3']);
  });

  it('空输入安全', () => {
    expect(mergeCursorPageItems([], [], resolveKey)).toEqual([]);
    expect(mergeCursorPageItems([{ id: '1' }], [], resolveKey)).toEqual([{ id: '1' }]);
  });
});

describe('isInvalidCursorError', () => {
  it('后端 400 判定为游标失效', () => {
    expect(isInvalidCursorError(new ApiError('cursor 无效', { statusCode: 400 }))).toBe(true);
  });

  it('其它状态码与普通异常不视为游标失效', () => {
    expect(isInvalidCursorError(new ApiError('服务异常', { statusCode: 500 }))).toBe(false);
    expect(isInvalidCursorError(new Error('cursor 无效'))).toBe(false);
    expect(isInvalidCursorError(null)).toBe(false);
  });
});
