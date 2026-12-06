// 金额分级颜色工具（公共）：供扫码点餐、销售记录等模块统一复用
import { safeNum } from '@utils/utils';
import styles from '@styles/amountColor.module.less';

/**
 * 金额分级阈值配置（6 档段位，UI/UX Pro Max 设计）
 * 从低到高：T1(<30) 灰蓝 → T2(<100) 蓝 → T3(<300) 天蓝 → T4(<500) 紫 →
 *           T5(<1000) 橙 → T6(≥1000) 玫红
 */
const AMOUNT_TIERS = [
  { threshold: 30, className: styles.amountTier1, label: 'T1' },
  { threshold: 100, className: styles.amountTier2, label: 'T2' },
  { threshold: 300, className: styles.amountTier3, label: 'T3' },
  { threshold: 500, className: styles.amountTier4, label: 'T4' },
  { threshold: 1000, className: styles.amountTier5, label: 'T5' },
] as const;

/**
 * 根据订单金额获取对应的颜色等级样式类名
 * @param amount - 订单金额（单位：元）
 * @returns 对应的 CSS 模块类名
 * @example getAmountColorClass(5) → styles.amountTier1 (¥0-30 T1 灰蓝)
 * @example getAmountColorClass(555) → styles.amountTier5 (¥500-1000 T5 橙)
 */
export const getAmountColorClass = (amount: number): string => {
  const safeAmount = safeNum(amount);
  for (const tier of AMOUNT_TIERS) {
    if (safeAmount < tier.threshold) return tier.className;
  }
  return styles.amountTier6; // ¥1000+ T6 玫红
};

/** 规格标签样式类：圆角胶囊，颜色继承金额档位色 */
export const specTagClass: string = styles.specTag;

/** 「自助」标签样式类：固定品牌主题色胶囊（跨模块共用，换色只改 amountColor.module.less） */
export const selfServiceTagClass: string = styles.selfServiceTag;
