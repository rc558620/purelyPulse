// src/components/CascadePickerView/types.ts

import type { FormSize } from '../types';

export type CascadeValue = string | number;

export type CascadeOption = {
  label: string;
  value: CascadeValue;
  disabled?: boolean;
  children?: CascadeOption[];
  /** 选中该项时回传的完整值路径，用于 UI 层级与业务编码层级不一致的场景。 */
  valuePath?: CascadeValue[];
};

/** @alias CascadeOption - 兼容别名 */
export type CascaderOption = CascadeOption;

/** 级联层级索引（0 表示第一列） */
export type CascadeLevel = number;

/** PC 下拉面板定位（fixed，相对视口）：top / bottom 二选一，避免面板被父级 overflow 裁切 */
export interface CascaderDropdownPos {
  top?: number;
  bottom?: number;
  left: number;
  /** 面板内容区最大高度（px），按触发器上下可用空间收敛 */
  maxHeight: number;
}

export interface CascadePickerViewProps {
  options: CascadeOption[];
  value?: CascadeValue[];
  defaultValue?: CascadeValue[];
  onChange?: (value: CascadeValue[]) => void;
  placeholder?: string;
  onVisibleChange?: (visible: boolean) => void;
  visible?: boolean;
  /** 强制指定显示模式，不指定则自动检测 */
  mode?: 'mobile' | 'pc';
  /** 输入状态，FormItem 校验失败时注入 'error' */
  status?: 'error' | undefined;
  /** 输入框前缀内容（图标等） */
  prefix?: React.ReactNode;
  /** 是否允许清除，默认 false */
  allowClear?: boolean;
  /** 自定义根节点 className */
  className?: string;
  /** 选择框尺寸，默认 medium（未传时继承 Form 的 size）。 */
  size?: FormSize;
}
