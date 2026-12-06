// 通用纯图标按钮：只有图标没有文案，强制 aria-label 保证无障碍名称。
import React, { memo } from 'react';
import { cx } from '@utils/utils';
import { IconSpinner } from '@components/ui/_shared/icons';
import styles from './IconButton.module.less';

export type IconButtonVariant = 'ghost' | 'secondary' | 'primary' | 'custom';
export type IconButtonSize = 'small' | 'medium' | 'large';
export type IconButtonShape = 'square' | 'circle';

export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
    /** 图标节点，如 `<IconPlus width="16" height="16" />` */
    icon: React.ReactNode;
    /** 无障碍名称（必填）：读屏与自动化测试的唯一名称来源 */
    'aria-label': string;
    /**
     * 视觉变体：
     * ghost 默认透明底 / secondary 白底描边 / primary 绿底白图标 /
     * custom 外观完全由调用方 className 接管（组件不设背景 / 边框 / 文字色，
     * 调用方需自行声明 border，否则会露出浏览器默认边框；组件只补键盘焦点样式）
     */
    variant?: IconButtonVariant;
    /** 尺寸：small 2.8rem / medium 3.6rem（默认）/ large 4.4rem */
    size?: IconButtonSize;
    /** 形状：square 圆角方形（默认）/ circle 圆形 */
    shape?: IconButtonShape;
    /** 激活态（如头部模式切换按钮的选中项） */
    active?: boolean;
    /** 加载中：替换图标为 spinner 并禁用点击 */
    loading?: boolean;
    /** 自定义类名 */
    className?: string;
}

/** 全站通用纯图标按钮 */
const IconButton = memo(function IconButton({
    icon,
    variant = 'ghost',
    size = 'medium',
    shape = 'square',
    active = false,
    loading = false,
    disabled,
    type = 'button',
    className,
    ...rest
}: IconButtonProps) {
    const isDisabled = disabled || loading;

    return (
        <button
            type={type}
            disabled={isDisabled}
            aria-pressed={active || undefined}
            className={cx(
                styles.iconBtn,
                styles[`variant-${variant}`],
                styles[`size-${size}`],
                shape === 'circle' ? styles.circle : styles.square,
                active && styles.active,
                loading && styles.loading,
                className,
            )}
            {...rest}
        >
            {loading ? <IconSpinner width={16} height={16} className={styles.spinner} /> : icon}
        </button>
    );
});

export default IconButton;
