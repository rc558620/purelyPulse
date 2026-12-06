// 应用运行时外壳：组合全局 Provider、运行期配置注入与路由出口。
import { BrowserRouter } from 'react-router-dom';
import { UserProvider } from '@contexts';
import AnimatedRoutes from '@/app/components/AnimatedRoutes/AnimatedRoutes';
import RouteIdlePreloader from '@/app/components/RouteIdlePreloader/RouteIdlePreloader';
import { useGlobalErrorListening } from '@/app/hooks/useGlobalErrorListening';

/**
 * 路由 basename：跟随 vite 的 BASE_URL，本地为 '/'，GitHub Pages 部署为 '/purelyPulse/'。
 *
 * 不传 basename 时，BrowserRouter 会把 '/purelyPulse/login' 当成路由 '/purelyPulse/login'，
 * 与路由表里的 '/login' 全不匹配，子路径部署下每个深链都会落到兜底路由。
 */
const APP_BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

function AppShell() {
  useGlobalErrorListening();

  return (
    <UserProvider>
      <BrowserRouter basename={APP_BASENAME}>
        <RouteIdlePreloader />
        <AnimatedRoutes />
      </BrowserRouter>
    </UserProvider>
  );
}

export default AppShell;
