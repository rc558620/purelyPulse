// 必须走 /vitest 子入口：默认入口只声明 jest 命名空间的匹配器，
// 不会扩展 vitest 的 Assertion<T>，导致 toBeInTheDocument 等断言报 ts(2339)
import '@testing-library/jest-dom/vitest';

// jsdom 未实现 Element.scrollTo（滚轮选择列等滚动定位组件依赖），
// 测试环境补 no-op 兜底；真实浏览器均原生支持，不影响线上行为。
if (typeof Element !== 'undefined' && typeof Element.prototype.scrollTo !== 'function') {
  Element.prototype.scrollTo = (() => {}) as Element['scrollTo'];
}
