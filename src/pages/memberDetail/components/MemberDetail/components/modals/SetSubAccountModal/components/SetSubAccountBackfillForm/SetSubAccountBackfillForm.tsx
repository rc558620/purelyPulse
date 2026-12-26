// SetSubAccountBackfillForm：补录子账号加价的内联表单（只读数量 + 加价 + 确认 / 取消）。
import React from 'react';
import { cx } from '@utils/utils';
import styles from '../../SetSubAccountModal.module.less';

interface SetSubAccountBackfillFormProps {
  /** 只读的子账号数量展示值：镜像顶部配额输入框，此处仅展示不可编辑 */
  countValue: string;
  /** 子账号加价输入值；留空提交表示撤销补录 */
  amountValue: string;
  isAmountEmpty: boolean;
  /** 加价是否通过后端格式校验，非法时禁用提交 */
  isAmountValid: boolean;
  isSubmitting: boolean;
  isBackfillingSubAccount: boolean;
  onAmountChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

const SetSubAccountBackfillForm: React.FC<SetSubAccountBackfillFormProps> = ({
  countValue,
  amountValue,
  isAmountEmpty,
  isAmountValid,
  isSubmitting,
  isBackfillingSubAccount,
  onAmountChange,
  onSubmit,
  onCancel,
}) => {
  // 留空 = 撤销操作，用次级按钮样式；有值才是绿色主操作
  const submitBtnClassName = cx(
    isAmountEmpty && styles.lockedPriceMiniCancel,
    !isAmountEmpty && styles.lockedPriceMiniConfirm,
  );

  return (
    <div className={styles.lockedPriceBackfillForm}>
      <div className={cx(styles.lockedPriceBackfillField, styles.lockedPriceBackfillFieldReadOnly)}>
        <input
          type="text"
          className={styles.lockedPriceBackfillInput}
          placeholder="数量"
          aria-label="子账号数量"
          value={countValue}
          readOnly
        />
        <span className={styles.lockedPriceBackfillUnit}>个</span>
      </div>
      <div className={styles.lockedPriceBackfillField}>
        <span className={styles.lockedPriceBackfillUnit}>¥</span>
        <input
          type="text"
          inputMode="decimal"
          className={styles.lockedPriceBackfillInput}
          placeholder="加价"
          aria-label="子账号加价"
          value={amountValue}
          onChange={(event) => onAmountChange(event.target.value)}
        />
      </div>
      <button
        type="button"
        className={submitBtnClassName}
        onClick={onSubmit}
        disabled={isSubmitting || isBackfillingSubAccount || !isAmountValid}
      >
        {isBackfillingSubAccount ? '提交中...' : isAmountEmpty ? '撤销补录' : '确认'}
      </button>
      <button
        type="button"
        className={styles.lockedPriceMiniCancel}
        onClick={onCancel}
        disabled={isBackfillingSubAccount}
      >
        取消
      </button>
    </div>
  );
};

export default SetSubAccountBackfillForm;
