// SetSubAccountModal：编排子账号配额弹窗状态与提交流程。
import React, { useCallback, useEffect, useMemo } from 'react';
import SetSubAccountCapabilityCard from './components/SetSubAccountCapabilityCard/SetSubAccountCapabilityCard';
import SetSubAccountChangeBanner from './components/SetSubAccountChangeBanner/SetSubAccountChangeBanner';
import SetSubAccountEligibilityBanner from './components/SetSubAccountEligibilityBanner/SetSubAccountEligibilityBanner';
import SetSubAccountFooter from './components/SetSubAccountFooter/SetSubAccountFooter';
import SetSubAccountHeader from './components/SetSubAccountHeader/SetSubAccountHeader';
import SetSubAccountLockedPriceCard from './components/SetSubAccountLockedPriceCard/SetSubAccountLockedPriceCard';
import SetSubAccountMemberCard from './components/SetSubAccountMemberCard/SetSubAccountMemberCard';
import SetSubAccountQuotaSection from './components/SetSubAccountQuotaSection/SetSubAccountQuotaSection';
import styles from './SetSubAccountModal.module.less';
import { QUOTA_MAX } from './SetSubAccountModal.constants';
import { useSubAccountQuotaEditor } from './hooks/useSubAccountQuotaEditor';
import type { SetSubAccountModalProps } from './SetSubAccountModal.types';

/** ESC 关闭：与 aria-modal 配套的键盘退出通路。 */
const ESCAPE_KEY = 'Escape';

/** 当前会员等级 → 子账号加价所属档位（AGES会员与年度都支持子账号加价）。 */
const CURRENT_SUB_ACCOUNT_PLAN_ID: Partial<Record<string, string>> = {
  annual: 'yearly',
  lifetime: 'lifetime',
};

// 档位展示名统一为「AGES会员」（历史旧称「永久会员」只作兼容）
const SUB_ACCOUNT_PLAN_NAMES: Record<string, string> = {
  yearly: '年度会员',
  lifetime: 'AGES会员',
};

const SetSubAccountModal: React.FC<SetSubAccountModalProps> = ({
  member,
  currentLevel,
  currentCapability,
  isSubmitting,
  onClose,
  onConfirm,
  isResettingLockedPrice = false,
  onResetLockedPrice,
  isBackfillingSubAccount = false,
  onBackfillSubAccountAmount,
}) => {
  // 以实时能力快照为准：会员到期 / 降级月季后即使等级标签仍显示原档位，
  // 也不再允许配置子账号（后端会按实时权益拒绝）
  const isEligible =
    currentCapability?.subAccountEligible ??
    (currentLevel === 'annual' || currentLevel === 'lifetime');
  const initialQuota = isEligible ? (currentCapability?.subAccountQuota ?? 0) : 0;
  // 成交价快照：让运营看得到「当前是什么价、子账号加价补录了没有」，
  // 而不只是一个重置按钮
  const lockedPrices = useMemo(() => member.lockedPrices ?? [], [member.lockedPrices]);
  // 年 / AGES会员即使没有成交快照（如重置后被清空 / 从未成交），
  // 也必须始终给出当前档位的子账号加价输入框，否则运营无法配置这部分续费价
  const editableLockedPrices = useMemo(() => {
    if (!isEligible) {
      return lockedPrices;
    }

    const currentPlanId = CURRENT_SUB_ACCOUNT_PLAN_ID[currentLevel];
    if (!currentPlanId || lockedPrices.some((item) => item.planId === currentPlanId)) {
      return lockedPrices;
    }

    return [
      ...lockedPrices,
      {
        planId: currentPlanId,
        planName: SUB_ACCOUNT_PLAN_NAMES[currentPlanId] ?? currentPlanId,
        priceDisplay: '',
        subAccountAmountDisplay: null,
        subAccountCount: initialQuota > 0 ? initialQuota : null,
        renewalPriceDisplay: null,
        source: 'admin' as const,
        sourceLabel: '',
        lockedAt: 0,
        isDealLocked: false,
      },
    ];
  }, [currentLevel, initialQuota, isEligible, lockedPrices]);

  const {
    selectedQuota,
    inputValue,
    isZeroSelected,
    isQuotaChanged,
    handleToggleEnabled,
    handleInputChange,
    handleInputBlur,
    handleInputFocus,
  } = useSubAccountQuotaEditor({ initialQuota, isEligible });

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === ESCAPE_KEY && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isSubmitting, onClose]);

  const handleConfirm = useCallback(async (): Promise<void> => {
    if (isSubmitting || !isEligible || !isQuotaChanged) {
      return;
    }

    await Promise.resolve(onConfirm(selectedQuota));
  }, [isEligible, isQuotaChanged, isSubmitting, onConfirm, selectedQuota]);


  // 不适用会员（已到期/降级月季）或配额无变化时禁止提交：
  // 到期会员的展示额度是归零后的 0，误提交会把库里原有权额清空并吊销子账号
  const isConfirmDisabled = isSubmitting || !isEligible || !isQuotaChanged;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="配置子账号"
    >
      <div className={styles.sheet}>
        <div className={styles.dragHandle} aria-hidden="true" />

        <SetSubAccountHeader isSubmitting={isSubmitting} onClose={onClose} />

        <div className={styles.sheetBody}>
          <SetSubAccountMemberCard
            member={member}
            currentLevel={currentLevel}
            initialQuota={initialQuota}
          />
          {!isEligible ? <SetSubAccountEligibilityBanner /> : null}
          <SetSubAccountQuotaSection
            isEligible={isEligible}
            isZeroSelected={isZeroSelected}
            selectedQuota={selectedQuota}
            inputValue={inputValue}
            quotaMax={QUOTA_MAX}
            onToggleClose={handleToggleEnabled}
            onInputChange={handleInputChange}
            onInputBlur={handleInputBlur}
            onInputFocus={handleInputFocus}
          />
          <SetSubAccountCapabilityCard />

          {onResetLockedPrice ? (
            <SetSubAccountLockedPriceCard
              lockedPrices={editableLockedPrices}
              quotaCount={selectedQuota}
              isEligible={isEligible}
              isSubmitting={isSubmitting}
              isResettingLockedPrice={isResettingLockedPrice}
              isBackfillingSubAccount={isBackfillingSubAccount}
              onResetLockedPrice={onResetLockedPrice}
              onBackfillSubAccountAmount={onBackfillSubAccountAmount}
            />
          ) : null}

          {isQuotaChanged ? (
            <SetSubAccountChangeBanner
              initialQuota={initialQuota}
              selectedQuota={selectedQuota}
            />
          ) : null}
        </div>

        <SetSubAccountFooter
          isSubmitting={isSubmitting}
          isConfirmDisabled={isConfirmDisabled}
          onClose={onClose}
          onConfirm={handleConfirm}
        />
      </div>
    </div>
  );
};

export default SetSubAccountModal;
