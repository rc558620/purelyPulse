// 打印小票图标按钮（扫码点餐订单详情头部 / 销售记录展开区共用）
// 只负责视觉与提示，点击后的打印通道由调用方决定。
import React, { memo } from 'react';
import Tooltip from '@components/ui/feedback/Tooltip/Tooltip';
import { IconPrintReceipt } from '@components/ui/_shared/icons';
import { cx } from '@utils/utils';
import styles from './PrintReceiptIconButton.module.less';

export interface PrintReceiptIconButtonProps {
  /** 点击打印：由调用方决定是浏览器打印还是后端下发。 */
  onClick: () => void;
  /**
   * 视觉基调：
   * - neutral：灰底图标、hover 变主色（扫码点餐订单详情头部既有样式）
   * - primary：主色（绿色）图标，用于销售记录补打入口
   */
  tone?: 'neutral' | 'primary';
  /** 打印中：显示加载态并禁用，避免连点重复出票。 */
  busy?: boolean;
  /** 外部禁用。 */
  disabled?: boolean;
  /** 追加类名（布局用）。 */
  className?: string;
}

const PrintReceiptIconButton: React.FC<PrintReceiptIconButtonProps> = ({
  onClick,
  tone = 'neutral',
  busy = false,
  disabled = false,
  className,
}) => {
  const isDisabled = disabled || busy;

  return (
    <Tooltip
      title="打印小票"
      placement="bottom"
      color="lime"
      className={styles.printTooltip}
    >
      <button
        type="button"
        className={cx(
          styles.printBtn,
          tone === 'primary' && styles.printBtnPrimary,
          className,
        )}
        onClick={isDisabled ? undefined : onClick}
        disabled={isDisabled}
        aria-label="打印小票"
        aria-busy={busy || undefined}
      >
        {busy ? (
          <span className={styles.spinner} aria-hidden="true" />
        ) : (
          <IconPrintReceipt width="18" height="18" />
        )}
      </button>
    </Tooltip>
  );
};

export default memo(PrintReceiptIconButton);
