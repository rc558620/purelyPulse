// useSubAccountBackfillForm：管理成交价快照的内联补录表单（同一时刻只展开一个档位）。
import { useCallback, useState } from 'react';
import { safeNum } from '@utils/utils';
import { QUOTA_MAX, SUB_ACCOUNT_AMOUNT_PATTERN } from '../SetSubAccountModal.constants';
import type { SetSubAccountModalProps } from '../SetSubAccountModal.types';
import type { MemberLockedPrice } from '@pages/memberList/memberList.pricing.types';

/** 补录提交器：缺失时表示当前弹窗未提供补录入口。 */
type BackfillSubmitter = NonNullable<SetSubAccountModalProps['onBackfillSubAccountAmount']>;

/** 内联补录表单的受控状态与操作集合，由列表向下分发给各档位条目。 */
export interface SubAccountBackfillForm {
  /** 当前展开补录表单的档位 planId；null 表示未展开 */
  expandedPlanId: string | null;
  /** 只读数量展示值：直接镜像弹窗顶部配额输入框（关闭旁边的数字） */
  countValue: string;
  amountValue: string;
  /** 金额留空提交 = 撤销补录（后端据此把子账号两列置空），按钮文案要如实反映 */
  isAmountEmpty: boolean;
  /** 金额是否通过后端 `^\d+(\.\d{1,2})?$` 校验；留空合法，属于撤销操作 */
  isAmountValid: boolean;
  onAmountChange: (value: string) => void;
  onStart: (item: MemberLockedPrice) => void;
  onCancel: () => void;
  onSubmit: (item: MemberLockedPrice) => void;
}

interface UseSubAccountBackfillFormParams {
  /** 未提供时不抛错：表单入口整体隐藏 */
  onBackfillSubAccountAmount?: BackfillSubmitter;
  /** 弹窗顶部当前选中的子账号配额；补录表单的数量只读镜像它，提交时同值写入 */
  quotaCount: number;
}

/** 数量解析失败的兜底值：负数是非法数量，据此判定「本次不动数量」。 */
const EMPTY_COUNT = -1;

export const useSubAccountBackfillForm = ({
  onBackfillSubAccountAmount,
  quotaCount,
}: UseSubAccountBackfillFormParams): SubAccountBackfillForm => {
  // 一次只展开一个档位，避免运营同时改两行看串
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [amountValue, setAmountValue] = useState<string>('');

  // 数量不再单独录入：直接读顶部配额输入框的当前值（0 = 关闭，按空串展示）
  const countValue =
    Number.isFinite(quotaCount) && quotaCount > 0
      ? String(Math.min(QUOTA_MAX, Math.trunc(quotaCount)))
      : '';

  const onAmountChange = useCallback((value: string): void => {
    const matched = value.replace(/[^\d.]/g, '').match(/^\d*(\.\d{0,2})?/);
    setAmountValue(matched ? matched[0] : '');
  }, []);

  const onStart = useCallback((item: MemberLockedPrice): void => {
    setExpandedPlanId(item.planId);
    setAmountValue(item.subAccountAmountDisplay ?? '');
  }, []);

  const onCancel = useCallback((): void => {
    setExpandedPlanId(null);
    setAmountValue('');
  }, []);

  const onSubmit = useCallback(
    async (item: MemberLockedPrice): Promise<void> => {
      if (!onBackfillSubAccountAmount) {
        return;
      }

      const trimmedAmount = amountValue.trim();
      const parsedCount = safeNum(Number.parseInt(countValue, 10), EMPTY_COUNT);

      // 数量为空 / 0 = 本次不动数量（只想改加价），绝不能补成 0：
      // 后端把「未传」与「0」区分开，0 会覆盖掉已录入的数量
      const didSucceed = await onBackfillSubAccountAmount(item, {
        ...(parsedCount >= 1 ? { subAccountCount: parsedCount } : {}),
        subAccountAmountDisplay: trimmedAmount,
      });

      // 提交失败时保留表单：清掉会让运营刚填的数量 / 加价白填一遍
      if (didSucceed) {
        onCancel();
      }
    },
    [amountValue, countValue, onBackfillSubAccountAmount, onCancel],
  );

  const trimmedAmount = amountValue.trim();

  return {
    expandedPlanId,
    countValue,
    amountValue,
    isAmountEmpty: trimmedAmount === '',
    isAmountValid: trimmedAmount === '' || SUB_ACCOUNT_AMOUNT_PATTERN.test(trimmedAmount),
    onAmountChange,
    onStart,
    onCancel,
    onSubmit,
  };
};
