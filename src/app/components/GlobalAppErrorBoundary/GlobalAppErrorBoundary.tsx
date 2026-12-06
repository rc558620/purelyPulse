// 应用级错误边界：捕获子树渲染异常，上报后降级为全局兜底页。
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { showToast } from '@components/ui/feedback/Toast';
import { reportGlobalError } from '@utils/errorReporting';
import GlobalErrorFallback from '@/app/components/GlobalErrorFallback/GlobalErrorFallback';

/** 渲染异常的统一提示文案。 */
const GLOBAL_RENDER_ERROR_MESSAGE = '页面渲染异常，请刷新页面后重试';

interface GlobalAppErrorBoundaryProps {
  children: ReactNode;
}

interface GlobalAppErrorBoundaryState {
  hasError: boolean;
}

/**
 * 使用 class 是 React 错误边界的硬性要求：
 * 目前函数组件没有 getDerivedStateFromError / componentDidCatch 等价能力。
 */
class GlobalAppErrorBoundary extends Component<GlobalAppErrorBoundaryProps, GlobalAppErrorBoundaryState> {
  state: GlobalAppErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): GlobalAppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    reportGlobalError(error, {
      source: 'react-render',
      details: {
        componentStack: errorInfo.componentStack,
      },
    });
    showToast({ message: GLOBAL_RENDER_ERROR_MESSAGE, type: 'error' });
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return <GlobalErrorFallback onReload={this.handleReload} />;
    }

    return this.props.children;
  }
}

export default GlobalAppErrorBoundary;
