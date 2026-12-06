// LoadErrorState 失败态图标集合：服务端异常、网络异常、通用告警与重试箭头。
import React from 'react';

type SvgProps = React.SVGProps<SVGSVGElement>;

/** 服务端异常：断开的云服务 */
export const IconLoadErrorServer = (props: SvgProps) => (
    <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
    >
        <path d="M7 17.5a4 4 0 0 1-.6-7.96 5.5 5.5 0 0 1 10.7-1.13A3.75 3.75 0 0 1 17.5 17.5" />
        <line x1="4" y1="20.5" x2="20" y2="4.5" />
    </svg>
);

/** 网络异常：断开的无线信号 */
export const IconLoadErrorNetwork = (props: SvgProps) => (
    <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
    >
        <path d="M2.5 8.5a15.5 15.5 0 0 1 8-3.9" />
        <path d="M13.5 4.7a15.5 15.5 0 0 1 8 3.8" />
        <path d="M6 12.2a10.5 10.5 0 0 1 3.2-2" />
        <path d="M14.8 10.3a10.5 10.5 0 0 1 3.2 1.9" />
        <path d="M9.2 15.7a5.6 5.6 0 0 1 5.6 0" />
        <circle cx="12" cy="19.3" r="1" fill="currentColor" stroke="none" />
        <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
);

/** 通用加载失败：三角形感叹号 */
export const IconLoadErrorWarning = (props: SvgProps) => (
    <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
    >
        <path d="M12 3.5 22 20.5H2L12 3.5Z" />
        <line x1="12" y1="9.5" x2="12" y2="14.5" />
        <circle cx="12" cy="17.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
);

/** 重试：环形刷新箭头 */
export const IconLoadRetry = (props: SvgProps) => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
    >
        <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1" />
        <polyline points="20.5 3.5 20.5 9 15 9" />
    </svg>
);
