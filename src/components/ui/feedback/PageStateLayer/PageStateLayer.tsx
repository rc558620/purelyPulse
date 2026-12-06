// 整页状态层：把加载 / 失败态挂到页面容器（position: relative）上，按可视中心上下居中
import React from 'react';
import { cx } from '@utils/utils';
import styles from './PageStateLayer.module.less';

export interface PageStateLayerProps {
  /** 状态内容，通常为 LoadingState / LoadErrorState */
  children: React.ReactNode;
  /** 是否允许点击：失败态的重试按钮需要开启 */
  interactive?: boolean;
  /** 额外类名 */
  className?: string;
}

const PageStateLayer: React.FC<PageStateLayerProps> = ({
  children,
  interactive = false,
  className,
}) => (
  <div className={cx(styles.stateLayer, className)}>
    <div className={cx(styles.layerContent, interactive && styles.layerContentInteractive)}>
      {children}
    </div>
  </div>
);

export default React.memo(PageStateLayer);
