// 补录表单：数量只读（镜像顶部配额）并带后缀「个」，加价带前缀「¥」。
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SetSubAccountBackfillForm from '../SetSubAccountBackfillForm';

const renderForm = (overrides: Partial<React.ComponentProps<typeof SetSubAccountBackfillForm>> = {}) =>
  render(
    <SetSubAccountBackfillForm
      countValue="8"
      amountValue="800"
      isAmountEmpty={false}
      isAmountValid
      isSubmitting={false}
      isBackfillingSubAccount={false}
      onAmountChange={vi.fn()}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
      {...overrides}
    />,
  );

describe('SetSubAccountBackfillForm', () => {
  it('数量输入框只读展示顶部配额值，并带后缀「个」', () => {
    renderForm();

    const countInput = screen.getByLabelText('子账号数量') as HTMLInputElement;
    expect(countInput.value).toBe('8');
    expect(countInput.readOnly).toBe(true);
    expect(screen.getByText('个')).toBeInTheDocument();
  });

  it('加价输入框带前缀「¥」且可编辑', () => {
    renderForm();

    const amountInput = screen.getByLabelText('子账号加价') as HTMLInputElement;
    expect(amountInput.value).toBe('800');
    expect(amountInput.readOnly).toBe(false);
    expect(screen.getByText('¥')).toBeInTheDocument();
  });
});
