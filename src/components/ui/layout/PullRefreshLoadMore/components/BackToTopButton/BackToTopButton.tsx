// 回到顶部悬浮按钮
import React, { memo } from 'react';
import IconButton from '@components/ui/action/IconButton';
import styles from '../../PullRefreshLoadMore.module.less';
import { IconBackToTopArrow } from '../PullRefreshLoadMoreIcons/PullRefreshLoadMoreIcons';

interface BackToTopButtonProps {
  /** 是否显示按钮 */
  visible: boolean;
  /** 按钮无障碍文案 */
  label: string;
  /** 点击后回到顶部 */
  onClick: () => void;
}

const BackToTopButton: React.FC<BackToTopButtonProps> = memo(({ visible, label, onClick }) => {
  if (!visible) {
    return null;
  }

  // 全局 IconButton custom 变体：触达盒与圆形由组件提供，渐变与定位由样式类接管
  return (
    <IconButton
      variant="custom"
      size="large"
      shape="circle"
      className={styles.backToTopBtn}
      onClick={onClick}
      aria-label={label}
      title={label}
      icon={<IconBackToTopArrow className={styles.backToTopIcon} />}
    />
  );
});

BackToTopButton.displayName = 'BackToTopButton';

export default BackToTopButton;
