import type React from 'react';
import type { FormSize } from '../types';

export type SelectValue = string | number;
export type SelectMode = 'single' | 'multiple';
export type SelectDisplayMode = 'mobile' | 'pc';
export type SelectChangeValue<M extends SelectMode = SelectMode> = M extends 'multiple'
  ? SelectValue[]
  : SelectValue | undefined;

export type SelectOption = {
  label: string;
  value: SelectValue;
  disabled?: boolean;
};

export interface SelectOptionRenderInfo {
  index: number;
  keyword: string;
  isSelected: boolean;
}

export type SelectOptionRender = (
  option: SelectOption,
  info: SelectOptionRenderInfo,
) => React.ReactNode;

interface SelectViewSharedProps {
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  displayMode?: SelectDisplayMode;
  /** PC 端下拉面板弹出方向，默认向下。 */
  popupPlacement?: 'bottom' | 'top';
  prefix?: React.ReactNode;
  status?: 'error' | undefined;
  allowClear?: boolean;
  /** 是否禁用整个选择器（不可打开面板、不可清除、视觉态变灰）。 */
  disabled?: boolean;
  /** 由 FormItem 注入的 label 关联 id，落在 trigger 上供读屏关联。 */
  'aria-labelledby'?: string;
  className?: string;
  triggerClassName?: string;
  textClassName?: string;
  optionRender?: SelectOptionRender;
  /** 选择框尺寸，默认 medium（未传时继承 Form 的 size）。 */
  size?: FormSize;
}

export interface SingleSelectViewProps extends SelectViewSharedProps {
  mode?: 'single';
  value?: SelectChangeValue<'single'>;
  defaultValue?: SelectChangeValue<'single'>;
  onChange?: (value: SelectChangeValue<'single'>) => void;
} // onChange 参数类型: SelectValue | undefined — 选中时为 SelectValue，清空时为 undefined

export interface MultipleSelectViewProps extends SelectViewSharedProps {
  mode: 'multiple';
  value?: SelectChangeValue<'multiple'>;
  defaultValue?: SelectChangeValue<'multiple'>;
  onChange?: (value: SelectChangeValue<'multiple'>) => void;
}

export type SelectViewProps = SingleSelectViewProps | MultipleSelectViewProps;

// 注意：涉及数字展示的 UI 仍需通过 safeNum 做安全格式化，本文件仅负责类型定义。
export interface UseSelectStateOptions<M extends SelectMode = SelectMode> {
  options: SelectOption[];
  value?: SelectChangeValue<M>;
  defaultValue?: SelectChangeValue<M>;
  onChange?: (value: SelectChangeValue<M>) => void;
  mode: M;
  isControlled?: boolean;
  onClose: () => void;
}

export interface UseSelectStateReturn {
  displayText: string;
  selectedValues: SelectValue[];
  searchText: string;
  deferredSearch: string;
  isStale: boolean;
  filteredOptions: SelectOption[];
  handleSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleSearchClear: () => void;
  draftValues: SelectValue[];
  syncDraftToSelected: () => void;
  resetDraft: () => void;
  isSelected: (val: SelectValue) => boolean;
  handleSingleSelect: (val: SelectValue) => void;
  handleMultiToggle: (val: SelectValue) => void;
  handleMultiConfirm: () => void;
  handleClear: (e: React.MouseEvent) => void;
}

export interface SelectPanelSharedProps {
  isMultiple: boolean;
  filteredOptions: SelectOption[];
  searchText: string;
  deferredSearch: string;
  isStale: boolean;
  searchable: boolean;
  searchPlaceholder: string;
  isSelected: (val: SelectValue) => boolean;
  onSingleSelect: (val: SelectValue) => void;
  onMultiToggle: (val: SelectValue) => void;
  onMultiConfirm: () => void;
  onSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSearchClear: () => void;
  optionRender?: SelectOptionRender;
}

export interface SelectOptionRowProps {
  option: SelectOption;
  index: number;
  isSelected: boolean;
  isMultiple: boolean;
  keyword: string;
  onSingleSelect: (val: SelectValue) => void;
  onMultiToggle: (val: SelectValue) => void;
  optionRender?: SelectOptionRender;
}

export interface SelectMobilePanelProps extends SelectPanelSharedProps {
  visible: boolean;
  isClosing: boolean;
  onClose: () => void;
  onTransitionEnd: () => void;
}

export interface SelectPcDropdownProps extends SelectPanelSharedProps {
  isClosing: boolean;
  popupPlacement: 'bottom' | 'top';
  onAnimationEnd: () => void;
}
