import { describe, expect, it } from 'vitest';
import { isMembershipExpiredError, MEMBERSHIP_EXPIRED_CODE } from '../membershipExpired';

describe('isMembershipExpiredError', () => {
  it('识别响应体中的会员过期业务码', () => {
    expect(
      isMembershipExpiredError({
        statusCode: 403,
        message: '会员已到期，追加点单需续费后使用',
        response: { data: { statusCode: 403, code: MEMBERSHIP_EXPIRED_CODE } },
      }),
    ).toBe(true);
  });

  it('识别 businessCode 上的会员过期标识', () => {
    expect(
      isMembershipExpiredError({ statusCode: 403, businessCode: MEMBERSHIP_EXPIRED_CODE }),
    ).toBe(true);
  });

  it('非 403 不识别，避免把普通错误误判成需要续费', () => {
    expect(
      isMembershipExpiredError({
        statusCode: 400,
        response: { data: { code: MEMBERSHIP_EXPIRED_CODE } },
      }),
    ).toBe(false);
  });

  it('其他业务码不识别', () => {
    expect(
      isMembershipExpiredError({ statusCode: 403, response: { data: { code: 'OTHER' } } }),
    ).toBe(false);
  });

  it('缺少响应体时不识别', () => {
    expect(isMembershipExpiredError({ statusCode: 403 })).toBe(false);
  });

  it('非对象输入不识别', () => {
    expect(isMembershipExpiredError(null)).toBe(false);
    expect(isMembershipExpiredError(undefined)).toBe(false);
    expect(isMembershipExpiredError('403')).toBe(false);
  });
});
