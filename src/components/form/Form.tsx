// 表单容器组件，负责上下文注入与提交流程管理。
import React, { useEffect, useRef, useMemo, useCallback, type FormEvent, type ReactNode } from 'react';
import { cx } from '@utils/utils';
import { FormContext, FORM_SIZE_DEFAULT } from './context';
import { useForm } from './useForm';
import styles from './Form.module.less';
import type { FormContextType, FormErrorMap, FormFieldName, FormInstance, FormRequiredMark, FormSize, FormValues } from './types';
/** 表单组件属性。 */
export interface FormProps<T extends FormValues = FormValues> {
    /** 外部传入的表单实例。 */
    form?: FormInstance<T>;
    /** 表单校验通过后的提交回调，支持异步。 */
    onFinish?: (values: T) => void | Promise<void>;
    /** 表单校验失败后的回调。 */
    onFinishFailed?: (errors: FormErrorMap<T>) => void;
    /** 表单子节点。 */
    children: ReactNode;
    /** 自定义样式类名。 */
    className?: string;
    /** 全局必填标识策略，行为对齐 antd 5。 */
    requiredMark?: FormRequiredMark;
    /** 全局控件尺寸，默认 medium；单个控件显式传 size 时以控件为准。 */
    size?: FormSize;
    /** 表单初始值。 */
    initialValues?: Partial<T>;
    /** 表单 DOM id，供外部 submit 按钮的 form 属性关联。 */
    id?: string;
}

/** 内部表单组件实现。 */
const InternalForm = <T extends FormValues = FormValues>({
    form,
    onFinish,
    onFinishFailed,
    children,
    className,
    requiredMark = true,
    size = FORM_SIZE_DEFAULT,
    initialValues,
    id,
}: FormProps<T>): React.JSX.Element => {
    const [internalForm] = useForm<T>();
    const formInstance = form ?? internalForm;

    /** 首次渲染时将 initialValues 写入表单 store，仅执行一次。 */
    const initialsAppliedRef = useRef(false);
    useEffect(() => {
        if (initialsAppliedRef.current || !initialValues) return;
        initialsAppliedRef.current = true;
        Object.entries(initialValues).forEach(([key, value]) => {
            formInstance.setFieldValue(key as FormFieldName<T>, value as T[FormFieldName<T>]);
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /** 用 ref 保存最新的回调，避免 handleSubmit 闭包过期。 */
    const onFinishRef = useRef(onFinish);
    const onFinishFailedRef = useRef(onFinishFailed);
    useEffect(() => { onFinishRef.current = onFinish; }, [onFinish]);
    useEffect(() => { onFinishFailedRef.current = onFinishFailed; }, [onFinishFailed]);

    /** 用 ref 存储 formInstance，确保 handleSubmitRef 内始终读到最新实例。 */
    const formInstanceRef = useRef(formInstance);
    useEffect(() => { formInstanceRef.current = formInstance; }, [formInstance]);

    /** 稳定的提交函数 ref：通过 ref 间接读取最新 formInstance / onFinish / onFinishFailed。 */
    const handleSubmitRef = useRef(async (e?: FormEvent): Promise<void> => {
        if (e) {
            e.preventDefault();
        }
        let values: T;
        try {
            values = await formInstanceRef.current.validateFields();
        } catch (validationErrors) {
            /* onFinishFailed 的语义是「字段校验失败」：只有校验阶段的 rejection 才交给它。 */
            onFinishFailedRef.current?.(validationErrors as FormErrorMap<T>);
            return;
        }

        /*
         * 提交阶段抛出的业务异常绝不能回灌到 onFinishFailed：页面侧普遍用
         * Object.values(errors).find(Boolean) 取首条文案，把 ApiError 这类异常对象
         * 当错误表传进去会取到 'ApiError' 字面量并二次弹出，掩盖真实失败原因。
         * 业务失败已由调用方（service / 页面）提示，这里就地结束，保持
         * 「提交失败不改表单、不中断页面」的既有行为。
         */
        try {
            await onFinishRef.current?.(values);
        } catch {
            /* 调用方已完成错误提示，禁止在此重复消费 */
        }
    });
    const handleSubmit = handleSubmitRef.current;

    /** 将真实 submit 注入到 formInstance，使 form.submit() 能触发 onFinish。 */
    useEffect(() => {
        const fi = formInstance as unknown as { __setSubmit?: (fn: (e?: FormEvent) => Promise<void>) => void };
        fi.__setSubmit?.(handleSubmit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formInstance]);

    /** 稳定的 submit 函数，避免 contextValue 引用变化。 */
    const stableSubmit = useCallback((e?: FormEvent) => handleSubmitRef.current(e), []);

    /** useMemo 保持 contextValue 引用稳定，仅在 formInstance 变化时重新创建。
     *  这样所有消费 FormContext 的 FormItem 不会因父组件渲染而重新渲染。 */
    const contextValue: FormContextType = useMemo(
        () => ({
            ...(formInstance as unknown as FormContextType),
            submit: stableSubmit,
            requiredMark,
            size,
        }),
         
        [formInstance, requiredMark, size, stableSubmit],
    );

    return (
        <FormContext.Provider value={contextValue}>
            <form
                id={id}
                onSubmit={handleSubmit}
                // 尺寸档位同时下发为 CSS 变量，供表单内的 Button 等非表单控件继承高度
                className={cx(
                    className,
                    size === 'large' && styles.sizeLarge,
                    size === 'small' && styles.sizeSmall,
                    size === 'medium' && styles.sizeMedium,
                )}
                noValidate
            >
                {children}
            </form>
        </FormContext.Provider>
    );
};

/** 表单组件导出类型。 */
type FormComponent = (<T extends FormValues = FormValues>(props: FormProps<T>) => React.JSX.Element) & {
    /** 创建表单实例 Hook。 */
    useForm: typeof useForm;
};

export const Form = Object.assign(InternalForm, { useForm }) as FormComponent;
