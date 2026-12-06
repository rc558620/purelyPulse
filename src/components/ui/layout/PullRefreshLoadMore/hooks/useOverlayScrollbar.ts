// 维护覆盖式滚动条：尺寸变化时重算，滚动时只更新位移，滚动期零 React 渲染、零布局读取
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { safeNum } from '@utils/utils';

interface UseOverlayScrollbarOptions {
  /** 滚动容器引用，提供滚动位置与可视高度 */
  containerRef: RefObject<HTMLDivElement | null>;
  /** 滚动内容引用，尺寸变化时触发重算 */
  contentRef: RefObject<HTMLDivElement | null>;
  /** 滚动条轨道引用，负责显隐与对齐 */
  railRef: RefObject<HTMLDivElement | null>;
  /** 滚动条滑块引用，负责高度与位移 */
  thumbRef: RefObject<HTMLDivElement | null>;
  /** 是否启用覆盖式滚动条，关闭时始终保持隐藏 */
  enabled?: boolean;
}

interface ScrollbarMetrics {
  /** 内容可滚动总距离（px） */
  maxScrollTop: number;
  /** 滑块可移动总距离（px） */
  maxThumbTop: number;
}

/** 滑块最小高度（px）：内容极长时仍可辨认与定位 */
const THUMB_MIN_HEIGHT = 28;

/** 溢出判定容差（px）：规避亚像素取整导致的反复显隐抖动 */
const OVERFLOW_TOLERANCE = 1;

/** 写入阈值（px）：变化小于该值时跳过样式写入，避免无意义的重排与重绘 */
const WRITE_EPSILON = 0.5;

export const useOverlayScrollbar = ({
  containerRef,
  contentRef,
  railRef,
  thumbRef,
  enabled = true,
}: UseOverlayScrollbarOptions): void => {
  const frameRef = useRef<number | null>(null);
  const measurePendingRef = useRef(true);
  /** 尺寸相关量缓存：滚动时只做位移换算，不再读取任何布局属性 */
  const metricsRef = useRef<ScrollbarMetrics | null>(null);
  const thumbHeightRef = useRef(0);
  const thumbTopRef = useRef(-1);

  const hideRail = useCallback((): void => {
    const rail = railRef.current;
    metricsRef.current = null;
    if (!rail) {
      return;
    }
    rail.style.opacity = '0';
    rail.style.visibility = 'hidden';
  }, [railRef]);

  const syncThumbPosition = useCallback((): void => {
    const container = containerRef.current;
    const thumb = thumbRef.current;
    const metrics = metricsRef.current;
    if (!container || !thumb || !metrics) {
      return;
    }

    const scrollTop = Math.min(
      Math.max(safeNum(container.scrollTop), 0),
      metrics.maxScrollTop,
    );
    const thumbTop = metrics.maxScrollTop > 0
      ? (scrollTop / metrics.maxScrollTop) * metrics.maxThumbTop
      : 0;

    if (Math.abs(thumbTop - thumbTopRef.current) < WRITE_EPSILON) {
      return;
    }

    thumbTopRef.current = thumbTop;
    thumb.style.transform = `translate3d(0, ${thumbTop}px, 0)`;
  }, [containerRef, thumbRef]);

  const syncMetrics = useCallback((): void => {
    const container = containerRef.current;
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!container || !rail || !thumb) {
      return;
    }

    const viewportHeight = safeNum(container.clientHeight);
    const contentHeight = safeNum(container.scrollHeight);
    const isOverflow = enabled
      && viewportHeight > 0
      && contentHeight - viewportHeight > OVERFLOW_TOLERANCE;

    if (!isOverflow) {
      hideRail();
      return;
    }

    // 轨道对齐滚动视口：宿主元素可能带内边距（如页面给壳层加了 padding），
    // 必须按滚动容器的实际矩形定位，否则滚动条会偏出内容区。
    const host = (rail.offsetParent as HTMLElement | null) ?? rail.parentElement;
    if (host) {
      const hostRect = host.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      rail.style.top = `${containerRect.top - hostRect.top}px`;
      rail.style.height = `${containerRect.height}px`;
      rail.style.right = `${hostRect.right - containerRect.right}px`;
    }

    // 轨道高度取真实渲染高度，规避与实际视口之间的偏差
    const trackHeight = safeNum(rail.clientHeight) || viewportHeight;
    const rawThumbHeight = (viewportHeight / contentHeight) * trackHeight;
    const thumbHeight = Math.min(Math.max(rawThumbHeight, THUMB_MIN_HEIGHT), trackHeight);
    const maxThumbTop = Math.max(trackHeight - thumbHeight, 0);

    metricsRef.current = {
      maxScrollTop: contentHeight - viewportHeight,
      maxThumbTop,
    };

    if (Math.abs(thumbHeight - thumbHeightRef.current) >= WRITE_EPSILON) {
      thumbHeightRef.current = thumbHeight;
      thumb.style.height = `${thumbHeight}px`;
    }

    rail.style.visibility = 'visible';
    rail.style.opacity = '1';

    // 尺寸变化后位置比例会变，强制重算一次位移
    thumbTopRef.current = -1;
    syncThumbPosition();
  }, [containerRef, enabled, hideRail, railRef, syncThumbPosition, thumbRef]);

  const runSync = useCallback((): void => {
    if (measurePendingRef.current) {
      measurePendingRef.current = false;
      syncMetrics();
      return;
    }
    syncThumbPosition();
  }, [syncMetrics, syncThumbPosition]);

  /**
   * 合并到单帧执行：
   * 纯滚动只走位移换算（读 scrollTop + 写 transform），不触发任何布局读写；
   * 尺寸/位置变化才走完整重算。
   */
  const scheduleSync = useCallback((needMeasure = false): void => {
    if (needMeasure) {
      measurePendingRef.current = true;
    }
    if (frameRef.current !== null) {
      return;
    }
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null;
      runSync();
    });
  }, [runSync]);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;

    if (!container || !enabled) {
      hideRail();
      return undefined;
    }

    const handleScroll = (): void => {
      scheduleSync();
    };
    const handleResize = (): void => {
      scheduleSync(true);
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    // jsdom / 低版本环境可能没有 ResizeObserver：退化为只依赖 scroll + resize
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
        scheduleSync(true);
      });

    resizeObserver?.observe(container);
    if (content) {
      resizeObserver?.observe(content);
    }

    scheduleSync(true);

    return () => {
      container.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [containerRef, contentRef, enabled, hideRail, scheduleSync]);
};
