// 行内紧凑操作按钮：用于列表行 / 卡片内的操作簇，固定 3rem 高、0.8rem 圆角、1.2rem 字号。
// 与页面级 CTA 用的 Button 区分：Button 是实心大按钮，本组件是描边小按钮。
import React, { memo } from 'react';
import { cx } from '@utils/utils';
import { IconSpinner } from '@components/ui/_shared/icons';
import styles from './InlineActionButton.module.less';

export type InlineActionVariant = 'primary' | 'danger' | 'ghost' | 'success' | 'warning';
export type InlineActionShape = 'rounded' | 'pill';
export type InlineActionSize = 'small' | 'medium';

export interface InlineActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    /** 语义色：primary 主色 / danger 危险 / ghost 次要 / success 正向确认 / warning 警示提示 */
    variant?: InlineActionVariant;
    /** 形状：rounded 圆角矩形（默认）/ pill 胶囊（页头、工具条内的强调小按钮） */
    shape?: InlineActionShape;
    /** 尺寸：small 行内操作 3rem（默认）/ medium 栏级、空态操作 3.6rem */
    size?: InlineActionSize;
    /**
     * 是否带浅色底：
     * primary 为主色实心白字；danger 为浅红底红字（悬停反白）；ghost 为浅灰底
     */
    filled?: boolean;
    /** 左侧图标节点，如 `<IconTrash width="14" height="14" />` */
    icon?: React.ReactNode;
    /** 加载中状态，禁用点击并显示 spinner */
    loading?: boolean;
    /** 按钮文案 */
    children: React.ReactNode;
    /** 自定义类名 */
    className?: string;
}

/** 行内紧凑操作按钮 */
const InlineActionButton = memo(function InlineActionButton({
    variant = 'primary',
    shape = 'rounded',
    size = 'small',
    filled = false,
    icon,
    loading = false,
    children,
    className,
    disabled,
    type = 'button',
    ...rest
}: InlineActionButtonProps) {
    const isDisabled = disabled || loading;

    return (
        <button
            type={type}
            disabled={isDisabled}
            className={cx(
                styles.inlineBtn,
                styles[`size-${size}`],
                styles[`variant-${variant}`],
                shape === 'pill' && styles.pill,
                filled && styles.filled,
                className,
            )}
            {...rest}
        >
            {loading ? (
                <IconSpinner width={14} height={14} className={styles.spinner} />
            ) : (
                icon
            )}
            <span>{children}</span>
        </button>
    );
});

export default InlineActionButton;
