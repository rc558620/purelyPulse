// 会员过期错误识别（B 端）。
//
// 会员到期后，追加点单、手动录单超限、空间超开等操作会被后端 403 拦截并带
// `MEMBERSHIP_EXPIRED` 业务码。这类错误不是「操作失败」，而是需要引导商家续费，
// 因此调用方需要能把它和普通错误区分开，展示带续费入口的弹窗而非普通 toast。
//
// 与后端 membership-downgrade.service.ts 的 MEMBERSHIP_EXPIRED_ERROR_CODE 保持一致。

/**
 * 会员过期错误的业务码。
 *
 * ⚠️ 修改此处必须同步另外两处，否则会员过期错误会被当成普通错误处理，
 * 商家看不到续费引导弹窗（静默降级，很难发现）。
 * 一致性由 purelyprofit-server 的 scripts/check-membership-contract.mjs 守护。
 */
export const MEMBERSHIP_EXPIRED_CODE = 'MEMBERSHIP_EXPIRED';

interface MaybeMembershipExpiredError {
  statusCode?: number;
  businessCode?: number | string;
  response?: { data?: unknown };
}

const readResponseCode = (payload: unknown): unknown => {
  if (typeof payload !== 'object' || payload === null) {
    return undefined;
  }

  return (payload as { code?: unknown }).code;
};

/**
 * 判断是否为「会员已到期」错误。
 *
 * 必须同时满足 403 与业务码匹配，避免把其他拒绝类错误误判成需要续费。
 * 业务码可能出现在 `businessCode`（业务信封展开）或 `response.data.code`
 * （HTTP 直接拒绝）两处，都要覆盖。
 */
export const isMembershipExpiredError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as MaybeMembershipExpiredError;
  if (candidate.statusCode !== 403) {
    return false;
  }

  if (candidate.businessCode === MEMBERSHIP_EXPIRED_CODE) {
    return true;
  }

  return readResponseCode(candidate.response?.data) === MEMBERSHIP_EXPIRED_CODE;
};
