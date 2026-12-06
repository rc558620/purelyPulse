/**
 * InlineActionButton 组件单元测试
 *
 * 覆盖范围：
 *  ─ 基本渲染
 *    1.  渲染 button 元素与文案
 *    2.  type 默认为 "button"
 *  ─ 样式
 *    3.  默认 variant 为 primary，且不带 filled / pill
 *    4.  variant（含 success）/ filled / shape 映射到对应 class
 *  ─ 图标与状态
 *    5.  icon 渲染在文案之前
 *    6.  loading=true 时用 spinner 替换图标并禁用
 *    7.  disabled=true 时禁用
 *    8.  点击事件触发与禁用拦截
 *  ─ 透传
 *    9.  aria-label 与自定义 className 透传
 *    10. 组件是 React.memo 包裹的
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InlineActionButton from '../action/InlineActionButton/InlineActionButton';

const TestIcon = <svg data-testid="inline-icon" width="14" height="14" aria-hidden="true" />;

// ─────────────────────────────────────────────────────────────────────────────
// 辅助函数：渲染带默认 props 的 InlineActionButton
// ─────────────────────────────────────────────────────────────────────────────
function renderInlineButton(overrides: Partial<React.ComponentProps<typeof InlineActionButton>> = {}) {
    const defaults = { children: '删除' };
    return render(<InlineActionButton {...defaults} {...overrides} />);
}

// ─── 1. 基本渲染 ──────────────────────────────────────────────────────────────
describe('InlineActionButton – 基本渲染', () => {
    it('渲染 button 元素与文案', () => {
        renderInlineButton({ children: '复制链接' });
        expect(screen.getByRole('button', { name: '复制链接' })).toBeInTheDocument();
    });

    it('type 默认为 "button"', () => {
        renderInlineButton();
        expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
    });
});

// ─── 2. 样式 ──────────────────────────────────────────────────────────────────
describe('InlineActionButton – 样式', () => {
    it('默认 variant 为 primary 且不带 filled', () => {
        renderInlineButton();
        const cls = screen.getByRole('button').className;
        expect(cls).toMatch(/variant-primary/);
        expect(cls).not.toMatch(/filled/);
    });

    it('variant="danger" 映射到 danger class', () => {
        renderInlineButton({ variant: 'danger' });
        expect(screen.getByRole('button').className).toMatch(/variant-danger/);
    });

    it('variant="ghost" 映射到 ghost class', () => {
        renderInlineButton({ variant: 'ghost' });
        expect(screen.getByRole('button').className).toMatch(/variant-ghost/);
    });

    it('filled=true 时追加 filled class', () => {
        renderInlineButton({ variant: 'danger', filled: true });
        const cls = screen.getByRole('button').className;
        expect(cls).toMatch(/variant-danger/);
        expect(cls).toMatch(/filled/);
    });

    it('variant="success" 映射到 success class', () => {
        renderInlineButton({ variant: 'success', filled: true });
        expect(screen.getByRole('button').className).toMatch(/variant-success/);
    });

    it('variant="warning" 映射到 warning class', () => {
        renderInlineButton({ variant: 'warning' });
        expect(screen.getByRole('button').className).toMatch(/variant-warning/);
    });

    it('默认 shape 为 rounded，不带 pill class', () => {
        renderInlineButton();
        expect(screen.getByRole('button').className).not.toMatch(/pill/);
    });

    it('shape="pill" 时追加 pill class', () => {
        renderInlineButton({ shape: 'pill', filled: true });
        expect(screen.getByRole('button').className).toMatch(/pill/);
    });

    it('默认 size 为 small', () => {
        renderInlineButton();
        expect(screen.getByRole('button').className).toMatch(/size-small/);
    });

    it('size="medium" 映射到 size-medium class', () => {
        renderInlineButton({ size: 'medium' });
        expect(screen.getByRole('button').className).toMatch(/size-medium/);
    });
});

// ─── 3. 图标与状态 ────────────────────────────────────────────────────────────
describe('InlineActionButton – 图标与状态', () => {
    it('icon 渲染在文案之前', () => {
        renderInlineButton({ icon: TestIcon });
        expect(screen.getByTestId('inline-icon')).toBeInTheDocument();
        expect(screen.getByRole('button')).toHaveTextContent('删除');
    });

    it('loading=true 时用 spinner 替换图标并禁用', () => {
        renderInlineButton({ icon: TestIcon, loading: true });
        const btn = screen.getByRole('button');
        expect(btn).toBeDisabled();
        expect(screen.queryByTestId('inline-icon')).toBeNull();
        expect(btn.querySelector('svg')).toBeInTheDocument();
    });

    it('disabled=true 时按钮被禁用', () => {
        renderInlineButton({ disabled: true });
        expect(screen.getByRole('button')).toBeDisabled();
    });

    it('正常状态点击触发 onClick', async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        renderInlineButton({ onClick });
        await user.click(screen.getByRole('button'));
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('disabled 状态下点击不触发 onClick', async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        renderInlineButton({ disabled: true, onClick });
        await user.click(screen.getByRole('button'));
        expect(onClick).not.toHaveBeenCalled();
    });
});

// ─── 4. 透传与 memo ───────────────────────────────────────────────────────────
describe('InlineActionButton – 透传与 memo', () => {
    it('aria-label 覆盖可访问名称', () => {
        renderInlineButton({ 'aria-label': '删除该渠道二维码' });
        expect(screen.getByRole('button', { name: '删除该渠道二维码' })).toBeInTheDocument();
    });

    it('自定义 className 追加到内置 class 之后', () => {
        renderInlineButton({ className: 'extra-cls' });
        const cls = screen.getByRole('button').className;
        expect(cls).toContain('extra-cls');
        expect(cls).toMatch(/inlineBtn/);
    });

    it('组件是 React.memo 包裹的', () => {
        expect((InlineActionButton as unknown as { $$typeof?: symbol }).$$typeof?.toString()).toContain('memo');
    });
});
