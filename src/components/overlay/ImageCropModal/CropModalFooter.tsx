// 裁剪弹窗底部按钮区：取消 / 使用原图（可选）/ 确定裁剪
import React from 'react';
import Button from '@components/ui/action/Button';
import styles from './ImageCropModal.module.less';

interface CropModalFooterProps {
  /** 点击取消回调 */
  onCancel: () => void;
  /** 点击确定裁剪回调 */
  onConfirm: () => void;
  /**
   * 点击「使用原图」回调，传入则显示该按钮，不传则隐藏。
   */
  onUseOriginal?: () => void;
}

const CropModalFooter: React.FC<CropModalFooterProps> = ({
  onCancel,
  onConfirm,
  onUseOriginal,
}) => (
  <div className={styles.modalFooter}>
    {/* 取消按钮 */}
    <Button variant="secondary" onClick={onCancel}>
      取消
    </Button>
    {/* 使用原图（可选） */}
    {onUseOriginal && (
      <Button variant="secondary" onClick={onUseOriginal}>
        使用原图
      </Button>
    )}
    {/* 确定裁剪 */}
    <Button onClick={onConfirm}>确定裁剪</Button>
  </div>
);

export default React.memo(CropModalFooter);
