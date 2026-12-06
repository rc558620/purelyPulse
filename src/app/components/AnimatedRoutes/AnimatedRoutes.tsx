// 路由动画出口：按转场动画帧渲染当前路由（纯渲染层，无业务逻辑）。
import { Suspense, useMemo } from 'react';
import { Route, Routes } from 'react-router-dom';
import { animated } from '@react-spring/web';
import { routeConfig } from '@/router';
import { useRouteTransition } from '@hooks/useRouteTransition';
import styles from './AnimatedRoutes.module.less';

/**
 * AnimatedRoutes —— 纯渲染层，无业务逻辑。
 *
 * Suspense 放在动画容器【外层】是关键：
 *  - chunk 未就绪时，Suspense 拦截整个动画层，旧页面保持可见（无 fallback 渲染）
 *  - chunk 就绪后，动画才开始播放，用户看到的始终是：旧页面 → 动画 → 新页面
 *  - 若 Suspense 在动画容器【内层】，空白 fallback 会随动画一起播放出来 → 白屏
 */
function AnimatedRoutes() {
  const transitions = useRouteTransition();

  // routeConfig 是模块级常量，永远不变。
  // 用 useMemo(空依赖) 缓存 map 结果，整个应用生命周期只计算一次，
  // 避免每次路由切换（location 变化 → AnimatedRoutes 重渲染）重新分配 JSX 数组对象。
  const routeElements = useMemo(
    () => routeConfig.map((route) => (
      <Route key={route.path} path={route.path} element={route.element} />
    )),
    [],
  );

  return (
    <Suspense fallback={null}>
      <div className={styles.routerContainer}>
        {transitions((style, loc) => (
          <animated.div className={styles.animatedPage} style={style}>
            {/* Routes 透传动画帧的 loc，确保路由与动画状态严格同步。 */}
            <Routes location={loc}>
              {routeElements}
            </Routes>
          </animated.div>
        ))}
      </div>
    </Suspense>
  );
}

export default AnimatedRoutes;
