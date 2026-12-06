// LoadErrorState 失败态组件单元测试：错误分类文案、重试交互与形态渲染。
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoadErrorState from '../feedback/LoadErrorState';

describe('LoadErrorState – 错误分类文案', () => {
    it('默认按通用失败渲染标题与兜底文案', () => {
        render(<LoadErrorState />);

        expect(screen.getByText('数据加载失败')).toBeInTheDocument();
        expect(screen.getByText('请求失败，请稍后重试')).toBeInTheDocument();
    });

    it('5xx 分类展示服务异常语义，不透出后端原文', () => {
        render(<LoadErrorState kind="server" />);

        expect(screen.getByText('服务暂时不可用')).toBeInTheDocument();
        expect(screen.getByText('服务异常，请稍后重试')).toBeInTheDocument();
    });

    it('网络异常分类使用独立的标题与文案', () => {
        render(<LoadErrorState kind="network" />);

        expect(screen.getByText('网络连接异常')).toBeInTheDocument();
        expect(screen.getByText('网络异常，请检查网络连接')).toBeInTheDocument();
    });

    it('自定义 title 与 desc 覆盖分类默认值', () => {
        render(<LoadErrorState kind="server" title="首页经营概览加载失败" desc="点击下方按钮重新获取" />);

        expect(screen.getByText('首页经营概览加载失败')).toBeInTheDocument();
        expect(screen.getByText('点击下方按钮重新获取')).toBeInTheDocument();
        expect(screen.queryByText('服务暂时不可用')).toBeNull();
    });

    it('根节点带 role="alert" 供读屏播报', () => {
        render(<LoadErrorState kind="server" />);

        expect(screen.getByRole('alert')).toBeInTheDocument();
    });
});

describe('LoadErrorState – 重试交互', () => {
    it('不传 onRetry 时不渲染重试按钮', () => {
        render(<LoadErrorState />);

        expect(screen.queryByRole('button')).toBeNull();
    });

    it('传入 onRetry 时渲染默认文案「重新加载」', () => {
        render(<LoadErrorState onRetry={vi.fn()} />);

        expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument();
    });

    it('点击重试按钮触发 onRetry', async () => {
        const onRetry = vi.fn();
        render(<LoadErrorState onRetry={onRetry} />);

        await userEvent.click(screen.getByRole('button', { name: '重新加载' }));

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it('retryText 可自定义按钮文案', () => {
        render(<LoadErrorState onRetry={vi.fn()} retryText="立即重试" />);

        expect(screen.getByRole('button', { name: '立即重试' })).toBeInTheDocument();
    });

    it('retrying=true 时按钮禁用并切换为「重试中…」', async () => {
        const onRetry = vi.fn();
        render(<LoadErrorState onRetry={onRetry} retrying />);

        const button = screen.getByRole('button', { name: '重试中…' });
        expect(button).toBeDisabled();

        await userEvent.click(button);
        expect(onRetry).not.toHaveBeenCalled();
    });
});

describe('LoadErrorState – 未传 kind 时按文案反推', () => {
    it('失败描述等于 5xx 统一文案时识别为服务端异常', () => {
        render(<LoadErrorState desc="服务异常，请稍后重试" />);

        expect(screen.getByText('服务暂时不可用')).toBeInTheDocument();
    });

    it('失败描述等于网络异常文案时识别为网络错误', () => {
        render(<LoadErrorState desc="网络异常，请检查网络连接" />);

        expect(screen.getByText('网络连接异常')).toBeInTheDocument();
    });

    it('显式 kind 优先于描述反推', () => {
        render(<LoadErrorState kind="forbidden" desc="服务异常，请稍后重试" />);

        expect(screen.getByText('暂无操作权限')).toBeInTheDocument();
    });

    it('无法识别的描述回落到通用失败标题', () => {
        render(<LoadErrorState desc="后端暂不可用" />);

        expect(screen.getByText('数据加载失败')).toBeInTheDocument();
    });
});

describe('LoadErrorState – 展示形态', () => {
    it('inline 形态同时渲染标题与描述', () => {
        render(<LoadErrorState variant="inline" title="实时数据加载失败" desc="连接已断开" onRetry={vi.fn()} />);

        expect(screen.getByText('实时数据加载失败')).toBeInTheDocument();
        expect(screen.getByText('连接已断开')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument();
    });

    it('compact 形态保留重试入口', () => {
        render(<LoadErrorState variant="compact" title="记录加载失败" onRetry={vi.fn()} />);

        expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument();
    });

    it('className 透传到根节点', () => {
        render(<LoadErrorState className="custom-class" />);

        expect(screen.getByRole('alert')).toHaveClass('custom-class');
    });
});
