/**
 * IconButton 组件单元测试
 *
 * 覆盖范围：
 *  ─ 基本渲染
 *    1.  渲染 button 元素，aria-label 作为可访问名称
 *    2.  type 默认为 "button"
 *  ─ 样式
 *    3.  默认 variant 为 ghost、size 为 medium、shape 为 square
 *    4.  variant（含 custom）/ size / shape 各自映射到对应 class
 *    5.  active=true 时含 active class 且 aria-pressed=true
 *  ─ 状态
 *    6.  disabled=true 时禁用
 *    7.  loading=true 时渲染 spinner、禁用点击、保留 aria-label
 *    8.  正常状态下点击触发 onClick
 *  ─ 透传
 *    9.  className 追加到内置 class 之后
 *    10. IconButton 是 React.memo 包裹的组件
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IconButton from '../action/IconButton/IconButton';

const TestIcon = <svg data-testid="test-icon" width="16" height="16" aria-hidden="true" />;

// ─────────────────────────────────────────────────────────────────────────────
// 辅助函数：渲染带默认 props 的 IconButton
// ─────────────────────────────────────────────────────────────────────────────
function renderIconButton(overrides: Partial<React.ComponentProps<typeof IconButton>> = {}) {
    const defaults = { icon: TestIcon, 'aria-label': '新增' };
    return render(<IconButton {...defaults} {...overrides} />);
}

// ─── 1. 基本渲染 ──────────────────────────────────────────────────────────────
describe('IconButton – 基本渲染', () => {
    it('渲染 button 元素且 aria-label 作为可访问名称', () => {
        renderIconButton({ 'aria-label': '关闭弹窗' });
        expect(screen.getByRole('button', { name: '关闭弹窗' })).toBeInTheDocument();
    });

    it('type 默认为 "button"', () => {
        renderIconButton();
        expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
    });
});

// ─── 2. 样式 ──────────────────────────────────────────────────────────────────
describe('IconButton – 样式', () => {
    it('默认 variant=ghost / size=medium / shape=square', () => {
        renderIconButton();
        const cls = screen.getByRole('button').className;
        expect(cls).toMatch(/variant-ghost/);
        expect(cls).toMatch(/size-medium/);
        expect(cls).toMatch(/square/);
    });

    it('variant / size / shape 映射到对应 class', () => {
        renderIconButton({ variant: 'primary', size: 'large', shape: 'circle' });
        const cls = screen.getByRole('button').className;
        expect(cls).toMatch(/variant-primary/);
        expect(cls).toMatch(/size-large/);
        expect(cls).toMatch(/circle/);
    });

    it('variant="custom" 只输出 custom class，不含任一预设变体', () => {
        renderIconButton({ variant: 'custom' });
        const cls = screen.getByRole('button').className;
        expect(cls).toMatch(/variant-custom/);
        expect(cls).not.toMatch(/variant-ghost/);
        expect(cls).not.toMatch(/variant-secondary/);
        expect(cls).not.toMatch(/variant-primary/);
    });

    it('active=true 时含 active class 且 aria-pressed=true', () => {
        renderIconButton({ active: true });
        const btn = screen.getByRole('button');
        expect(btn.className).toMatch(/active/);
        expect(btn).toHaveAttribute('aria-pressed', 'true');
    });

    it('active=false 时不设置 aria-pressed', () => {
        renderIconButton();
        expect(screen.getByRole('button')).not.toHaveAttribute('aria-pressed');
    });
});

// ─── 3. 状态 ──────────────────────────────────────────────────────────────────
describe('IconButton – 状态', () => {
    it('disabled=true 时按钮被禁用', () => {
        renderIconButton({ disabled: true });
        expect(screen.getByRole('button')).toBeDisabled();
    });

    it('loading=true 时渲染 spinner 并禁用', () => {
        renderIconButton({ loading: true });
        expect(screen.getByRole('button')).toBeDisabled();
        expect(screen.getByRole('button').querySelector('svg')).toBeInTheDocument();
        expect(screen.queryByTestId('test-icon')).toBeNull();
    });

    it('loading=true 时点击不触发 onClick', async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        renderIconButton({ loading: true, onClick });
        await user.click(screen.getByRole('button'));
        expect(onClick).not.toHaveBeenCalled();
    });

    it('正常状态下点击触发 onClick', async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        renderIconButton({ onClick });
        await user.click(screen.getByRole('button'));
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});

// ─── 4. 透传 ──────────────────────────────────────────────────────────────────
describe('IconButton – 透传与 memo', () => {
    it('自定义 className 被追加到内置 class 之后', () => {
        renderIconButton({ className: 'extra-cls' });
        const cls = screen.getByRole('button').className;
        expect(cls).toContain('extra-cls');
        expect(cls).toMatch(/iconBtn/);
    });

    it('IconButton 是 React.memo 包裹的组件', () => {
        expect((IconButton as unknown as { $$typeof?: symbol }).$$typeof?.toString()).toContain('memo');
    });
});
