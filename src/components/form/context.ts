// 表单上下文定义，统一管理表单项与表单实例通信。
import { createContext, useContext } from 'react';
import type { FormContextType, FormSize } from './types';

/** 表单控件默认尺寸档位。 */
export const FORM_SIZE_DEFAULT: FormSize = 'medium';

export const FormContext = createContext<FormContextType | null>(null);

/** 获取表单上下文。 */
export const useFormContext = (): FormContextType => {
    const context = useContext(FormContext);
    if (!context) {
        throw new Error('Form 相关组件必须在 Form 容器内使用');
    }
    return context;
};

/**
 * 解析控件最终尺寸：组件 size 优先，其次表单级 size，最后默认 medium。
 * 不抛错，允许控件在 Form 之外独立使用。
 */
export const useFormSize = (size?: FormSize): FormSize => {
    const context = useContext(FormContext);
    return size ?? context?.size ?? FORM_SIZE_DEFAULT;
};
