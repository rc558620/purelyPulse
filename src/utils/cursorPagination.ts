// 游标分页公共工具：把后端 nextCursor / hasMore 归一为前端翻页状态，并提供游标失效识别与翻页去重合并。
// 游标对前端不透明：本文件只做「原样保存 / 原样回传」，禁止解析、拼接或猜测内部结构。
import { ApiError } from '@utils/http';

/** 后端游标分页响应中与翻页相关的原始字段（业务字段由各 service 自行映射）。 */
export interface CursorPageFieldsDTO {
  /** 是否还有下一页；恒等于 nextCursor 非空 */
  hasMore?: boolean | null;
  /** 下一页游标，null 表示已到底；原样回传给下次请求的 cursor 参数 */
  nextCursor?: string | null;
}

/** 前端翻页状态：hasMore 与 nextCursor 必须同时成立。 */
export interface CursorPageState {
  /** 是否还有下一页 */
  hasMore: boolean;
  /** 下一页游标；undefined 表示已到底 */
  nextCursor?: string;
}

/** 空翻页状态：已到底，无可用游标。 */
export const EMPTY_CURSOR_PAGE_STATE: CursorPageState = { hasMore: false };

/** 归一化游标：仅接受非空字符串，null / undefined / 空白 / 非字符串一律视为「没有下一页」。 */
export const normalizeCursor = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue : undefined;
};

/**
 * 把后端分页字段归一为前端翻页状态。
 *
 * 恒等式 hasMore === (nextCursor !== undefined) 由本函数保证：缺少 nextCursor 时一律判定为已到底，
 * 避免「hasMore 为真但无游标可用」导致加载更多空转或死循环。
 */
export const resolveCursorPageState = (
  dto: CursorPageFieldsDTO | null | undefined,
): CursorPageState => {
  const nextCursor = normalizeCursor(dto?.nextCursor);
  if (nextCursor === undefined) {
    return EMPTY_CURSOR_PAGE_STATE;
  }

  const hasMoreFlag = typeof dto?.hasMore === 'boolean' ? dto.hasMore : true;
  return hasMoreFlag ? { hasMore: true, nextCursor } : EMPTY_CURSOR_PAGE_STATE;
};

/** 是否为「游标失效」错误：后端对非法 cursor 返回 400，调用方应丢弃游标并回到第一页。 */
export const isInvalidCursorError = (error: unknown): boolean =>
  error instanceof ApiError && error.statusCode === 400;

/**
 * 翻页合并：按业务主键去重，保留服务端顺序（新页追加在尾部）。
 * 游标翻页期间若有新增 / 删除，相邻两页仍可能重叠，去重可避免同一业务记录渲染两次。
 */
export const mergeCursorPageItems = <Item>(
  current: readonly Item[],
  next: readonly Item[],
  resolveKey: (item: Item) => string,
): Item[] => {
  const mergedItems: Item[] = [];
  const seenKeys = new Set<string>();

  [...current, ...next].forEach((item) => {
    const itemKey = resolveKey(item);
    if (seenKeys.has(itemKey)) {
      return;
    }

    seenKeys.add(itemKey);
    mergedItems.push(item);
  });

  return mergedItems;
};
