// LoadingState 组件测试：文案兜底、居中容器结构、撑满高度开关与无障碍标签
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import LoadingState from '../LoadingState';

describe('LoadingState – 基础渲染', () => {
  it('不传文案时展示默认加载文案', () => {
    render(<LoadingState />);
    expect(screen.getByText('正在加载数据...')).toBeInTheDocument();
  });

  it('透传文案同时作为加载器无障碍标签', () => {
    render(<LoadingState text="订单数据加载中..." />);
    expect(screen.getByText('订单数据加载中...')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', '订单数据加载中...');
  });

  it('默认不撑满父容器，开启 fullHeight 后追加撑满类名', () => {
    const { container, rerender } = render(<LoadingState text="加载中..." />);
    const baseClassName = (container.firstChild as HTMLElement).className;

    expect(baseClassName).toMatch(/loadingState/);
    expect(baseClassName).not.toMatch(/isFullHeight/);

    rerender(<LoadingState text="加载中..." fullHeight />);
    expect((container.firstChild as HTMLElement).className).toMatch(/isFullHeight/);
  });

  it('支持透传额外类名', () => {
    const { container } = render(<LoadingState text="加载中..." className="custom-state" />);
    expect((container.firstChild as HTMLElement).className).toContain('custom-state');
  });
});
