// 通用行内编辑列表项名称展示（部门、职位等）
import React, { memo } from 'react';
import { cx } from '@utils/utils';
import styles from './InlineItemLabel.module.less';

/** 名称字号档位：md 为列表默认 1.6rem，sm 用于更紧凑的列表行（1.4rem） */
export type InlineItemLabelSize = 'md' | 'sm';

export interface InlineItemLabelProps {
  name: string;
  /** 字号档位，默认 md（1.6rem） */
  size?: InlineItemLabelSize;
}

/** 空值占位文案 */
const EMPTY_FALLBACK = '—';

const InlineItemLabel: React.FC<InlineItemLabelProps> = ({ name, size = 'md' }) => {
  const displayText = name || EMPTY_FALLBACK;

  return (
    <div className={styles.info} aria-label={displayText}>
      <span className={cx(styles.name, size === 'sm' ? styles.sizeSm : styles.sizeMd)}>
        {displayText}
      </span>
    </div>
  );
};

/**
 * 自定义比较函数：将 undefined 与 "" 视为等价，
 * 避免空值边界场景下的无意义重渲染。
 */
function areEqual(
  prev: InlineItemLabelProps,
  next: InlineItemLabelProps,
): boolean {
  const prevName = prev.name || '';
  const nextName = next.name || '';
  return prevName === nextName && (prev.size ?? 'md') === (next.size ?? 'md');
}

export default memo(InlineItemLabel, areEqual);
