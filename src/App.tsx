// 应用根组件：统一装配全局错误边界、Toast 与应用运行时外壳。
import { ToastContainer } from '@components/ui/feedback/Toast';
import AppShell from '@/app/components/AppShell/AppShell';
import GlobalAppErrorBoundary from '@/app/components/GlobalAppErrorBoundary/GlobalAppErrorBoundary';

function App() {
  return (
    <>
      <GlobalAppErrorBoundary>
        <AppShell />
      </GlobalAppErrorBoundary>
      {/* 全局 Toast，渲染在错误边界外层，确保异常兜底时仍可响应全局提示。 */}
      <ToastContainer />
    </>
  );
}

export default App;
