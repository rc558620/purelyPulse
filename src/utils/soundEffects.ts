/**
 * 业务音效工具 —— 播放真实音频文件。
 *
 * 设计原则：
 *   1. 所有播放函数均为 fire-and-forget，调用方无需 await，绝不阻塞主流程。
 *   2. 内部完整 try-catch，即使音频加载失败也不影响业务逻辑。
 *   3. 使用 HTML5 Audio API，兼容性最佳。
 */

import coinSound from '@assets/sound/coin.mp3';
import plusSound from '@assets/sound/plus.mp3';
import minusSound from '@assets/sound/minus.mp3';
import handoverSound from '@assets/sound/handover.mp3';
import successSound from '@assets/sound/success.mp3';

/**
 * 播放金币到账音效 —— 确认并记账成功时播放。
 */
export const playCoinSound = (): void => {
  try {
    const audio = new Audio(coinSound);
    audio.volume = 0.6;
    audio.play().catch(() => {
      // 静默降级：音频播放失败（如浏览器自动播放策略拦截）不影响主流程
    });
  } catch {
    // 静默降级：Audio 构造失败不影响主流程
  }
};

/**
 * 播放增加音效 —— 数量/金额增加时播放。
 */
export const playPlusSound = (): void => {
  try {
    const audio = new Audio(plusSound);
    audio.volume = 0.4;
    audio.play().catch(() => {});
  } catch {
    // 静默降级
  }
};

/**
 * 播放减少音效 —— 数量/金额减少时播放。
 */
export const playMinusSound = (): void => {
  try {
    const audio = new Audio(minusSound);
    audio.volume = 0.4;
    audio.play().catch(() => {});
  } catch {
    // 静默降级
  }
};

/**
 * 播放交班成功音效 —— 交班操作成功时播放。
 */
export const playHandoverSound = (): void => {
  try {
    const audio = new Audio(handoverSound);
    audio.volume = 0.6;
    audio.play().catch(() => {});
  } catch {
    // 静默降级
  }
};

/**
 * 播放通用成功音效 —— 登录成功、注册成功等场景播放。
 */
export const playSuccessSound = (): void => {
  try {
    const audio = new Audio(successSound);
    audio.volume = 0.28;
    audio.play().catch(() => {});
  } catch {
    // 静默降级
  }
};
