// 全局状态标签：会员卡七态（生效中 / 即将到期 / 已过期 / 次数用尽 / 已冻结 / 已退款 / 已作废）与通用色调标签的统一展示
import { memo } from 'react';
import type { ReactNode } from 'react';
import { cx, safeStr } from '@utils/utils';
import styles from './StatusTag.module.less';

/** 标签色调：决定底色、文字色与描边 */
export type StatusTagTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/** 标签状态语义：前七项为会员卡展示状态，后三项为通用业务状态 */
export type StatusTagStatus =
  | 'active'
  | 'expiring'
  | 'expired'
  | 'exhausted'
  | 'frozen'
  | 'refunded'
  | 'voided'
  | 'enabled'
  | 'disabled'
  | 'pending';

/** 标签尺寸：sm 用于列表行内，md 用于详情头部 */
export type StatusTagSize = 'sm' | 'md';

/** 状态 → 色调；exhausted（次数用尽）与 expired 同为终点态，统一走中性灰避免误读为可用 */
const STATUS_TONE: Record<StatusTagStatus, StatusTagTone> = {
  active: 'success',
  expiring: 'warning',
  expired: 'neutral',
  exhausted: 'neutral',
  frozen: 'info',
  refunded: 'danger',
  // 已作废：权益终止终态，与「已退款」同为 danger 但文案不同，避免误读成钱已退
  voided: 'danger',
  enabled: 'success',
  disabled: 'neutral',
  pending: 'warning',
};

/** 状态 → 默认文案；业务侧有独立文案表时用 label 覆盖，保证同一场景只有一个文案源 */
const STATUS_LABEL: Record<StatusTagStatus, string> = {
  active: '生效中',
  expiring: '即将到期',
  expired: '已过期',
  exhausted: '次数用尽',
  frozen: '已冻结',
  refunded: '已退款',
  voided: '已作废',
  enabled: '已启用',
  disabled: '已停用',
  pending: '处理中',
};

/** 色调 → 样式类 */
const TONE_CLASS: Record<StatusTagTone, string> = {
  success: styles.toneSuccess,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
  info: styles.toneInfo,
  neutral: styles.toneNeutral,
};

/** 尺寸 → 样式类 */
const SIZE_CLASS: Record<StatusTagSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
};

export interface StatusTagProps {
  /** 业务状态：命中内置色调与默认文案 */
  status?: StatusTagStatus;
  /** 直接指定色调，优先级高于 status（用于无对应状态语义的场景） */
  tone?: StatusTagTone;
  /** 自定义文案，优先级高于 status 的默认文案 */
  label?: string;
  /** 自定义内容，优先级高于 label（需要图标 + 文案组合时使用） */
  children?: ReactNode;
  /** 尺寸，默认 sm */
  size?: StatusTagSize;
  /** 是否展示前置状态圆点，默认 false */
  dot?: boolean;
  /** 悬浮说明，用于补充完整状态解释（如到期时间） */
  title?: string;
  className?: string;
}

const StatusTag = memo<StatusTagProps>(({
  status,
  tone,
  label,
  children,
  size = 'sm',
  dot = false,
  title,
  className,
}) => {
  // 色调优先级：显式 tone > status 映射 > 中性
  const resolvedTone: StatusTagTone = tone ?? (status ? STATUS_TONE[status] : 'neutral');
  const labelText = safeStr(label, status ? STATUS_LABEL[status] : '');
  const content: ReactNode = children ?? labelText;

  // 既无状态也无文案时不占位，避免空胶囊
  if (content === '' || content === null || content === undefined) return null;

  return (
    <span
      className={cx(styles.tag, SIZE_CLASS[size], TONE_CLASS[resolvedTone], className)}
      title={title}
    >
      {/* 圆点纯装饰，状态语义由文案承载，故对读屏隐藏 */}
      {dot && <span className={styles.dot} aria-hidden="true" />}
      {content}
    </span>
  );
});

StatusTag.displayName = 'StatusTag';

export default StatusTag;
