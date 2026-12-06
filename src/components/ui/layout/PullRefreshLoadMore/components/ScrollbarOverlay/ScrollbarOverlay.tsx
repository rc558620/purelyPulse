// 覆盖式滚动条：叠加在滚动区右侧，不占用内容布局宽度
import React, { memo, type RefObject } from 'react';
import styles from '../../PullRefreshLoadMore.module.less';

interface ScrollbarOverlayProps {
  /** 轨道元素引用，由 useOverlayScrollbar 控制显隐 */
  railRef: RefObject<HTMLDivElement | null>;
  /** 滑块元素引用，由 useOverlayScrollbar 控制高度与位移 */
  thumbRef: RefObject<HTMLDivElement | null>;
}

const ScrollbarOverlay: React.FC<ScrollbarOverlayProps> = memo(({ railRef, thumbRef }) => (
  <div
    ref={railRef}
    className={styles.scrollbarRail}
    data-testid="pull-refresh-scrollbar"
    aria-hidden="true"
  >
    <div ref={thumbRef} className={styles.scrollbarThumb} />
  </div>
));

ScrollbarOverlay.displayName = 'ScrollbarOverlay';

export default ScrollbarOverlay;
