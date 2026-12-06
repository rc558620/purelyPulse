// CascaderPcDropdown — PC 端级联下拉多列面板
//
// Portal + fixed 定位：面板不再挂在触发器内部，避免被弹窗等祖先容器的
// overflow: hidden / auto 裁切（省市区三列在窄弹窗里被截断的问题）。
// 坐标在运行时由父组件写入 CSS 变量，具体定位规则仍收敛在 module.less。
// 自身只负责 UI 渲染，状态由父组件（CascaderView）通过 props 注入。

import React, { memo, type RefObject } from 'react';
import ReactDOM from 'react-dom';
import type {
  CascadeLevel,
  CascadeOption,
  CascadeValue,
} from './types';
import styles from './CascaderView.module.less';
import { cx } from '@utils/utils';
import { ChevronRightIcon } from '@components/form/_shared/icons';
import { isOptionSelected } from './useCascaderState';

// ─── PC 端单列选项条目 ────────────────────────────────────────────────────────

interface PcMenuItemProps {
  option: CascadeOption;
  isActive: boolean;
  onSelect: (val: CascadeValue, level: CascadeLevel) => void;
  level: CascadeLevel;
}

const PcCascaderMenuItem = memo(({ option, isActive, onSelect, level }: PcMenuItemProps) => (
  <div
    className={cx(
      styles['cascader-menu-item'],
      option.disabled && styles['disabled'],
      isActive && styles['active'],
    )}
    onClick={() => !option.disabled && onSelect(option.value, level)}
  >
    <span>{option.label}</span>
    {!!option.children?.length && (
      <ChevronRightIcon className={styles['cascader-menu-item-arrow']} size={12} />
    )}
  </div>
));
PcCascaderMenuItem.displayName = 'PcCascaderMenuItem';

// ─── 下拉面板 ─────────────────────────────────────────────────────────────────

export interface CascaderPcDropdownProps {
  isClosing: boolean;
  allLevels: CascadeOption[][];
  /** 用于高亮已选中项（显示 active 状态） */
  selectedValue: CascadeValue[];
  onSelect: (val: CascadeValue, level: CascadeLevel) => void;
  onAnimationEnd: () => void;
  /** 面板弹出方向：决定缩放动画的原点 */
  placement: 'top' | 'bottom';
  /** 面板 ref（父级用于点击外部判定与定位注入） */
  panelRef: RefObject<HTMLDivElement | null>;
}

const CascaderPcDropdown: React.FC<CascaderPcDropdownProps> = ({
  isClosing,
  allLevels,
  selectedValue,
  onSelect,
  onAnimationEnd,
  placement,
  panelRef,
}) => ReactDOM.createPortal(
  <div
    ref={panelRef}
    className={cx(
      styles['cascader-dropdown-pc'],
      placement === 'top' && styles['cascader-dropdown-pc-top'],
      isClosing && styles['closing'],
    )}
    onAnimationEnd={onAnimationEnd}
    role="listbox"
  >
    <div className={styles['cascader-menus']}>
      {allLevels.map((levelOptions, levelIndex) => (
        <div key={levelIndex} className={styles['cascader-menu']}>
          {levelOptions.map(option => (
            <PcCascaderMenuItem
              key={String(option.value)}
              option={option}
              isActive={isOptionSelected(option, selectedValue, levelIndex)}
              onSelect={onSelect}
              level={levelIndex}
            />
          ))}
        </div>
      ))}
    </div>
  </div>,
  document.body,
);

export default memo(CascaderPcDropdown);
