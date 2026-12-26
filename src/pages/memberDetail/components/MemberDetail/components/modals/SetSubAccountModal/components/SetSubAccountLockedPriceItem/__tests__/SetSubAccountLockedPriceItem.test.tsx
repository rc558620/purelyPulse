// 子账号成交价快照条目：只补录加价、未录入数量时不得显示「含 0 个子账号」。
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SetSubAccountLockedPriceItem from '../SetSubAccountLockedPriceItem';
import type { MemberLockedPrice } from '@pages/memberList/memberList.pricing.types';
import type { SubAccountBackfillForm } from '../../../hooks/useSubAccountBackfillForm';

const buildForm = (): SubAccountBackfillForm => ({
  expandedPlanId: null,
  countValue: '',
  amountValue: '',
  isAmountEmpty: true,
  isAmountValid: true,
  onAmountChange: vi.fn(),
  onStart: vi.fn(),
  onCancel: vi.fn(),
  onSubmit: vi.fn(),
});

const baseItem: MemberLockedPrice = {
  planId: 'yearly',
  planName: '年度会员',
  priceDisplay: '369',
  subAccountAmountDisplay: '100',
  subAccountCount: null,
  renewalPriceDisplay: '469',
  source: 'purchase',
  sourceLabel: '商家续费成交',
  lockedAt: 1773500000000,
};

describe('SetSubAccountLockedPriceItem', () => {
  it('count 为 null 时展示子账号加价而不是「含 0 个子账号」', () => {
    render(
      <SetSubAccountLockedPriceItem
        item={baseItem}
        form={buildForm()}
        canBackfill
        isSubmitting={false}
        isBackfillingSubAccount={false}
      />,
    );

    expect(screen.queryByText(/含 0 个子账号/)).not.toBeInTheDocument();
    expect(screen.getByText('子账号加价 ¥100 = ¥469')).toBeInTheDocument();
  });

  it('count 有值时按原口径展示包含数量', () => {
    render(
      <SetSubAccountLockedPriceItem
        item={{ ...baseItem, subAccountCount: 10 }}
        form={buildForm()}
        canBackfill
        isSubmitting={false}
        isBackfillingSubAccount={false}
      />,
    );

    expect(screen.getByText(/含 10 个子账号/)).toBeInTheDocument();
  });

  it('已录入加价时仍提供修改入口，不隐藏输入表单', () => {
    render(
      <SetSubAccountLockedPriceItem
        item={{ ...baseItem, subAccountCount: 5 }}
        form={buildForm()}
        canBackfill
        isSubmitting={false}
        isBackfillingSubAccount={false}
      />,
    );

    expect(screen.getByRole('button', { name: '修改子账号加价' })).toBeInTheDocument();
  });

  it('重置后的占位行标记为未锁价，不展示历史成交价与来源但仍可补录加价', () => {
    render(
      <SetSubAccountLockedPriceItem
        item={{
          ...baseItem,
          priceDisplay: '369',
          subAccountAmountDisplay: null,
          subAccountCount: 5,
          renewalPriceDisplay: null,
          isDealLocked: false,
        }}
        form={buildForm()}
        canBackfill
        isSubmitting={false}
        isBackfillingSubAccount={false}
      />,
    );

    expect(screen.getByText('未锁价')).toBeInTheDocument();
    expect(screen.queryByText('¥369')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '补录子账号加价' })).toBeInTheDocument();
  });
});
