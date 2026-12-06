// 通用加载失败态：按错误语义选择图标与文案，内置一键重试入口（block / inline / compact）。
import React, { memo, type ReactElement } from 'react';
import { cx } from '@utils/utils';
import { HTTP_ERROR_KIND_MESSAGES, type HttpErrorKind } from '@utils/http/errors';
import {
    IconLoadErrorNetwork,
    IconLoadErrorServer,
    IconLoadErrorWarning,
    IconLoadRetry,
} from './LoadErrorStateIcons';
import styles from './LoadErrorState.module.less';

/** 失败态展示形态。 */
export type LoadErrorStateVariant = 'block' | 'inline' | 'compact';

export interface LoadErrorStateProps {
    /** 错误语义分类，决定默认标题与图标；不传按通用失败处理 */
    kind?: HttpErrorKind;
    /** 自定义标题，覆盖 kind 默认标题 */
    title?: string;
    /** 失败原因描述，默认取 kind 对应的用户文案 */
    desc?: string;
    /** 重试回调，不传则不渲染重试按钮 */
    onRetry?: () => void;
    /** 重试进行中：按钮禁用并切换为「重试中…」 */
    retrying?: boolean;
    /** 重试按钮文案，默认「重新加载」 */
    retryText?: string;
    /** 展示形态，默认 block */
    variant?: LoadErrorStateVariant;
    /** 额外类名 */
    className?: string;
}

/** 各错误分类的默认标题。 */
const DEFAULT_TITLES: Record<HttpErrorKind, string> = {
    server: '服务暂时不可用',
    network: '网络连接异常',
    timeout: '请求超时',
    auth: '登录状态已失效',
    forbidden: '暂无操作权限',
    notFound: '数据不存在',
    conflict: '数据已变更',
    rateLimited: '操作过于频繁',
    request: '请求参数有误',
    business: '操作未成功',
    canceled: '请求已取消',
    unknown: '数据加载失败',
};

/** 各形态的图标容器类名。 */
const ICON_VARIANT_CLASS: Record<LoadErrorStateVariant, string> = {
    block: styles.iconBlock,
    inline: styles.iconInline,
    compact: styles.iconCompact,
};

/** 各形态的重试按钮类名。 */
const BUTTON_VARIANT_CLASS: Record<LoadErrorStateVariant, string> = {
    block: styles.retryBtnBlock,
    inline: styles.retryBtnInline,
    compact: styles.retryBtnCompact,
};

/** 根据错误分类选择图标：服务端异常与网络异常各自成态。 */
const resolveErrorIcon = (kind: HttpErrorKind): ReactElement => {
    if (kind === 'server') {
        return <IconLoadErrorServer />;
    }

    if (kind === 'network' || kind === 'timeout') {
        return <IconLoadErrorNetwork />;
    }

    return <IconLoadErrorWarning />;
};

/**
 * 未显式传 kind 时，用失败描述反推分类。
 * http 层已把 5xx / 网络中断 / 超时收口为文案表里的固定文案，命中等价于识别出对应分类。
 */
const resolveKindFromDesc = (desc?: string): HttpErrorKind | undefined => {
    if (!desc) {
        return undefined;
    }

    const matched = (Object.entries(HTTP_ERROR_KIND_MESSAGES) as Array<[HttpErrorKind, string]>)
        .find(([, message]) => message === desc);

    return matched?.[0];
};

const LoadErrorState: React.FC<LoadErrorStateProps> = memo(({
    kind,
    title,
    desc,
    onRetry,
    retrying = false,
    retryText = '重新加载',
    variant = 'block',
    className,
}) => {
    const resolvedKind = kind ?? resolveKindFromDesc(desc) ?? 'unknown';
    const resolvedTitle = title ?? DEFAULT_TITLES[resolvedKind];
    const resolvedDesc = desc ?? HTTP_ERROR_KIND_MESSAGES[resolvedKind];

    return (
        <div className={cx(styles.root, styles[variant], className)} role="alert" aria-live="polite">
            <div className={cx(styles.iconWrap, ICON_VARIANT_CLASS[variant])}>
                {resolveErrorIcon(resolvedKind)}
            </div>

            {variant === 'inline' ? (
                <div className={styles.inlineText}>
                    <p className={styles.inlineTitle}>{resolvedTitle}</p>
                    {resolvedDesc && <p className={styles.inlineDesc}>{resolvedDesc}</p>}
                </div>
            ) : (
                <>
                    <p className={styles.title}>{resolvedTitle}</p>
                    {resolvedDesc && <p className={styles.desc}>{resolvedDesc}</p>}
                </>
            )}

            {onRetry !== undefined && (
                <button
                    type="button"
                    className={cx(styles.retryBtn, BUTTON_VARIANT_CLASS[variant])}
                    onClick={onRetry}
                    disabled={retrying}
                >
                    {!retrying && <IconLoadRetry className={styles.retryIcon} />}
                    {retrying ? '重试中…' : retryText}
                </button>
            )}
        </div>
    );
});

LoadErrorState.displayName = 'LoadErrorState';

export default LoadErrorState;
