// 会员摘要派生 hook：把会员原始数据换算成详情页展示所需的到期文案与子账号补录信息。
import { useMemo } from 'react';
import {
  formatMemberDate,
  resolveSubAccountAddOnPriceDisplay,
  resolveSubAccountBackfillState,
} from '../../../memberDetail.utils';
import type { MemberDetailMemberSummary, MemberDetailMemberSummarySource } from '../MemberDetail.types';

/** 会员摘要派生 hook。 */
export const useMemberDetailMemberSummary = ({
  member,
  memberLevel,
  memberExpiry,
}: MemberDetailMemberSummarySource): MemberDetailMemberSummary => {
  // 到期时间只信后端权威值：AGES会员（历史称永久会员）实际是配置的 730 天，
  // 历史 AGES 也会由后端按 startsAt + 730 天推导；缺失时按普通会员一样不展示到期文案
  const membershipExpiry = memberExpiry;

  const membershipExpiryText =
    memberLevel === 'free' || !membershipExpiry
      ? null
      : `${formatMemberDate(membershipExpiry)} 到期`;

  const subAccountBackfillState = useMemo(
    () => resolveSubAccountBackfillState(memberLevel, member?.lockedPrices),
    [member, memberLevel],
  );

  const subAccountAddOnPriceDisplay = useMemo(
    () => resolveSubAccountAddOnPriceDisplay(memberLevel, member?.lockedPrices),
    [member, memberLevel],
  );

  return {
    membershipExpiry,
    membershipExpiryText,
    subAccountBackfillState,
    subAccountAddOnPriceDisplay,
  };
};
