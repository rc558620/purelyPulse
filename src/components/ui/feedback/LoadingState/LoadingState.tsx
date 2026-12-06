// 内容区统一加载态：复刻扫码点单页视觉（品牌色惯性旋转 + 提示文案，水平垂直居中）
import React from 'react';
import { cx, safeStr } from '@utils/utils';
import InertiaSpinner from '../InertiaSpinner';
import styles from './LoadingState.module.less';

export interface LoadingStateProps {
  /** 加载提示文案，同时作为无障碍标签 */
  text?: string;
  /** 是否撑满父容器高度：父容器需有确定高度，用于整页 / 整区加载 */
  fullHeight?: boolean;
  /** 额外类名 */
  className?: string;
}

const LoadingState: React.FC<LoadingStateProps> = ({
  text,
  fullHeight = false,
  className,
}) => {
  const loadingText = safeStr(text, '正在加载数据...');

  // 无障碍由内部 InertiaSpinner 的 role="status" 承担，避免嵌套双 live region
  return (
    <div className={cx(styles.loadingState, fullHeight && styles.isFullHeight, className)}>
      <InertiaSpinner spinning size="lg" variant="brand" spinningLabel={loadingText} />
      <p className={styles.loadingText}>{loadingText}</p>
    </div>
  );
};

export default React.memo(LoadingState);
