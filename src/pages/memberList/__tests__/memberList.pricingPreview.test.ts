// 成交价预览映射用例：议定价字段必须透传给续费价公式展示，避免 tooltip 漏算议定价。
import { describe, expect, it } from 'vitest';
import { toMemberPricingPreview } from '../memberList.price.mapper';

describe('toMemberPricingPreview', () => {
  it('透传后端的 overridePriceDisplay，供续费价公式说明使用', () => {
    expect(
      toMemberPricingPreview({
        targetPlanId: 'yearly',
        configPriceDisplay: '0.03',
        overridePriceDisplay: '444',
        subAccountAmountDisplay: '1000',
        renewalPriceDisplay: '1444',
        dealPriceDisplay: null,
      }),
    ).toEqual({
      targetPlanId: 'yearly',
      configPriceDisplay: '0.03',
      overridePriceDisplay: '444',
      subAccountAmountDisplay: '1000',
      renewalPriceDisplay: '1444',
      dealPriceDisplay: null,
    });
  });

  it('未议定时 overridePriceDisplay 归一为 null', () => {
    expect(
      toMemberPricingPreview({
        targetPlanId: 'yearly',
        configPriceDisplay: '369',
        overridePriceDisplay: null,
        subAccountAmountDisplay: '0',
        renewalPriceDisplay: '369',
        dealPriceDisplay: null,
      }).overridePriceDisplay,
    ).toBeNull();
  });

  it('响应异常时回落全零占位（含 overridePriceDisplay 为 null）', () => {
    expect(toMemberPricingPreview(null)).toEqual({
      targetPlanId: null,
      configPriceDisplay: '0',
      overridePriceDisplay: null,
      subAccountAmountDisplay: '0',
      renewalPriceDisplay: '0',
      dealPriceDisplay: null,
    });
  });
});
