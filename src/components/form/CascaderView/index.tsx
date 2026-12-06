// src/components/CascaderView/index.tsx
//
// 组装层：trigger 输入框 + 移动端面板 + PC 端下拉
// 状态由 useCascaderState / usePickerPopup / useDeviceType 分别管理

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SmallCloseIcon, ChevronDownIcon } from '@components/form/_shared/icons';
import type { CascadePickerViewProps, CascaderDropdownPos } from './types';
import styles from './CascaderView.module.less';
import { cx } from '@utils/utils';
import { useFormSize } from '../context';
import useDeviceType from '@components/form/_shared/useDeviceType';
import usePickerPopup from '@components/form/_shared/usePickerPopup';
import { useCascaderState } from './useCascaderState';
import CascaderMobilePanel from './CascaderMobilePanel';
import CascaderPcDropdown from './CascaderPcDropdown';

// ─── PC 下拉定位常量 ──────────────────────────────────────────────────────────

/** 面板与触发器之间的间距（px） */
const DROPDOWN_GAP = 6;
/** 面板与视口边缘的安全距离（px） */
const VIEWPORT_MARGIN = 8;
/** 面板单列最小宽度（与 .cascader-menu 的 min-width 对齐，px） */
const MENU_COLUMN_WIDTH = 160;
/** 面板内容区最大高度（与 .cascader-menus 的 max-height: 28rem 对齐，px） */
const PANEL_MAX_HEIGHT = 280;
/** 面板可用高度下限（px）：视口极矮时至少保留可滚动区域，避免面板塌成 0 高 */
const PANEL_MIN_HEIGHT = 120;

/**
 * 计算 PC 面板的 fixed 定位：
 * 水平方向夹在视口内（窄屏时不会被右侧裁掉），垂直方向按上下可用空间择优选边。
 */
const calcDropdownPos = (trigger: HTMLElement): CascaderDropdownPos => {
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  // 三列面板的保守宽度，用于右侧越界收敛
  const panelWidth = Math.min(
    MENU_COLUMN_WIDTH * 3,
    viewportWidth - VIEWPORT_MARGIN * 2,
  );
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(rect.left, viewportWidth - panelWidth - VIEWPORT_MARGIN),
  );

  const spaceBelow = viewportHeight - rect.bottom - DROPDOWN_GAP - VIEWPORT_MARGIN;
  const spaceAbove = rect.top - DROPDOWN_GAP - VIEWPORT_MARGIN;
  // 下方容不下完整面板且上方更宽裕时向上弹出
  const placeAbove = spaceBelow < Math.min(PANEL_MAX_HEIGHT, spaceAbove);

  // 可用高度夹在 [下限, 上限] 之间：既不留空白，也不让面板塌缩或超出视口
  const aboveMaxHeight = Math.max(Math.min(spaceAbove, PANEL_MAX_HEIGHT), PANEL_MIN_HEIGHT);
  const belowMaxHeight = Math.max(Math.min(spaceBelow, PANEL_MAX_HEIGHT), PANEL_MIN_HEIGHT);

  return placeAbove
    ? {
      bottom: viewportHeight - rect.top + DROPDOWN_GAP,
      left,
      maxHeight: aboveMaxHeight,
    }
    : {
      top: rect.bottom + DROPDOWN_GAP,
      left,
      maxHeight: belowMaxHeight,
    };
};

export const CascaderView: React.FC<CascadePickerViewProps> = ({
  options,
  value,
  defaultValue = [],
  onChange,
  placeholder = '请选择',
  mode,
  status,
  prefix,
  allowClear = false,
  className,
  size,
  onVisibleChange,
  visible: externalVisible,
}) => {
  const resolvedSize = useFormSize(size);
  // ── 设备类型（复用 _shared，mode prop 可强制覆盖） ────────────────────────
  const isMobile = useDeviceType(mode);

  // Portal 面板 ref，用于点击外部关闭时排除面板内部
  const panelRef = useRef<HTMLDivElement | null>(null);
  // usePickerPopup 只在挂载时读一次 extraInsideRefs，数组需保持引用稳定
  const extraInsideRefs = useMemo(() => [panelRef], []);

  // ── 面板开/关状态（复用 _shared，含 ESC + 点击外部关闭） ─────────────────
  const {
    visible,
    isClosing,
    wrapperRef,
    handleOpen,
    handleClose,
    handleAnimationEnd,
    handleKeyDown,
  } = usePickerPopup({ isMobile, externalVisible, onVisibleChange, extraInsideRefs });

  // ── PC 端下拉定位（Portal + fixed，避免被父级 overflow 裁切） ─────────────
  const [dropdownPos, setDropdownPos] = useState<CascaderDropdownPos | null>(null);

  // ── 用 ref 持有 resetLevel，打破 useCascaderState ↔ handleCloseWithReset 循环 ──
  // resetLevel 从 useCascaderState 里返回后赋值给 ref，
  // handleCloseWithReset / handleTriggerClick 通过 ref 调用，无需加入依赖数组。
  const resetLevelRef = useRef<() => void>(() => {});

  // Bug #7 fix: 用 ref 追踪 isClosing，避免 handleCloseWithReset 依赖 isClosing 状态
  // 导致回调重建，进而触发 useCascaderState 内所有依赖 onClose 的 useCallback 重建。
  // 同步动作放在 effect 里（render 阶段写 ref 属于副作用，会被 react-hooks 规则拦截）；
  // 所有读取点都是事件回调，均在 commit 之后触发，拿到的仍是最新值。
  const isClosingRef = useRef(isClosing);
  useEffect(() => {
    isClosingRef.current = isClosing;
  }, [isClosing]);

  const handleCloseWithReset = useCallback(() => {
    if (!isClosingRef.current) {
      resetLevelRef.current();
    }
    handleClose();
  }, [handleClose]);

  const handleTriggerClick = useCallback(() => {
    resetLevelRef.current();
    handleOpen();
  }, [handleOpen]);

  // ── 选中值状态 + 选择逻辑 ─────────────────────────────────────────────────
  const {
    selectedValue,
    internalValue,
    displayText,
    currentLevel,
    currentLevelOptions,
    handleMobileSelect,
    handleMobileBack,
    allLevels,
    handlePcSelect,
    handleClear,
    resetLevel,
  } = useCascaderState({
    options,
    value,
    defaultValue,
    onChange,
    isMobile,
    onClose: handleCloseWithReset,
  });

  // Bug #8 fix: 同样把 ref 同步放进 effect，避免 render 阶段写 ref；
  // resetLevel 每次渲染返回新引用时触发一次同步，成本可忽略
  useEffect(() => {
    resetLevelRef.current = resetLevel;
  }, [resetLevel]);

  // ── PC 端定位：打开时计算一次，并跟随祖先滚动 / 窗口尺寸变化重算 ──────────
  // 用 layoutEffect 保证首帧就位，避免面板先出现在错误位置再跳过去
  useLayoutEffect(() => {
    if (isMobile || !visible || isClosing) return;

    const updatePosition = () => {
      const trigger = wrapperRef.current;
      if (trigger) setDropdownPos(calcDropdownPos(trigger));
    };

    updatePosition();
    // capture 阶段监听，可捕获弹窗内部滚动容器触发的 scroll 事件
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isMobile, visible, isClosing, wrapperRef]);

  // 坐标只有运行时才知道，写入 CSS 变量交给 module.less 消费，避免在 JSX 里写 inline style
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !dropdownPos) return;

    panel.style.setProperty('--cascader-dropdown-left', `${dropdownPos.left}px`);
    panel.style.setProperty(
      '--cascader-dropdown-top',
      dropdownPos.top === undefined ? 'auto' : `${dropdownPos.top}px`,
    );
    panel.style.setProperty(
      '--cascader-dropdown-bottom',
      dropdownPos.bottom === undefined ? 'auto' : `${dropdownPos.bottom}px`,
    );
    panel.style.setProperty('--cascader-menus-max-height', `${dropdownPos.maxHeight}px`);
  }, [dropdownPos, visible]);

  // ── 渲染 ──────────────────────────────────────────────────────────────────
  const arrowOpen = !isMobile && (visible || isClosing);

  return (
    <div
      ref={wrapperRef}
      className={cx(styles['cascader-wrapper'], className)}
    >
      {/* 输入框触发区域 */}
      <div
        className={cx(
          styles['cascader-input'],
          status === 'error' && styles['cascader-input-error'],
          arrowOpen && styles['cascader-input-open'],
          resolvedSize === 'large' && styles.sizeLarge,
          resolvedSize === 'small' && styles.sizeSmall,
        )}
        onClick={handleTriggerClick}
        onKeyDown={handleKeyDown}
        role="combobox"
        tabIndex={0}
        aria-expanded={visible}
        aria-haspopup="listbox"
      >
        {prefix && <div className={styles['cascader-input-prefix']}>{prefix}</div>}

        <span
          className={
            displayText
              ? styles['cascader-input-text']
              : styles['cascader-input-placeholder']
          }
        >
          {displayText || placeholder}
        </span>

        {allowClear && selectedValue.length > 0 && (
          <button
            type="button"
            className={styles['cascader-clear-btn']}
            onClick={handleClear}
            aria-label="清除选择"
          >
            <SmallCloseIcon />
          </button>
        )}

        <ChevronDownIcon
          className={cx(
            styles['cascader-input-arrow'],
            arrowOpen && styles['cascader-input-arrow-open'],
          )}
        />
      </div>

      {isMobile ? (
        // ── 移动端：底部弹层（Portal 到 body） ────────────────────────────────
        <CascaderMobilePanel
          visible={visible}
          isClosing={isClosing}
          currentLevel={currentLevel}
          currentLevelOptions={currentLevelOptions}
          selectedValue={internalValue}
          onSelect={handleMobileSelect}
          onBack={handleMobileBack}
          onMaskClick={handleCloseWithReset}
          onTransitionEnd={handleAnimationEnd}
        />
      ) : (
        // ── PC 端：Portal 到 body 的 fixed 下拉多列 ────────────────────────────
        visible && (
          <CascaderPcDropdown
            isClosing={isClosing}
            allLevels={allLevels}
            selectedValue={internalValue}
            onSelect={handlePcSelect}
            onAnimationEnd={handleAnimationEnd}
            placement={dropdownPos?.bottom === undefined ? 'bottom' : 'top'}
            panelRef={panelRef}
          />
        )
      )}
    </div>
  );
};
