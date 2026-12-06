// 空闲预热器：在浏览器空闲时预下载高频页面 chunk，减少首次点击等待。
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { idlePreloadRoutePaths, preloadRoutes } from '@/router';

type IdleCallbackHandle = number;
type IdleCallbackOptions = { timeout?: number };
type IdleDeadline = { didTimeout: boolean; timeRemaining: () => number };
type IdleCallback = (deadline: IdleDeadline) => void;

type IdleCapableWindow = Window & typeof globalThis & {
  requestIdleCallback?: (callback: IdleCallback, options?: IdleCallbackOptions) => IdleCallbackHandle;
  cancelIdleCallback?: (handle: IdleCallbackHandle) => void;
};

/** 不支持 requestIdleCallback 时的降级延迟（ms）。 */
const FALLBACK_PRELOAD_DELAY = 500;

function RouteIdlePreloader() {
  const location = useLocation();

  useEffect(() => {
    const currentWindow = window as IdleCapableWindow;
    const preload = () => {
      preloadRoutes(idlePreloadRoutePaths, location.pathname);
    };

    if (currentWindow.requestIdleCallback) {
      const idleHandle = currentWindow.requestIdleCallback(() => {
        preload();
      }, { timeout: 1200 });

      return () => {
        currentWindow.cancelIdleCallback?.(idleHandle);
      };
    }

    const timeoutId = window.setTimeout(preload, FALLBACK_PRELOAD_DELAY);
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [location.pathname]);

  return null;
}

export default RouteIdlePreloader;
