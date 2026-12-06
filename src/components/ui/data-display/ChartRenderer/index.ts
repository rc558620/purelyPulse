export { default } from './ChartRenderer';
export type { ChartRendererProps } from './ChartRenderer';
// 骨架屏与 ChartRenderer 同源导出：调用方在「首次加载且无底图」时自行占位，避免图表空壳闪一次
export { default as ChartSkeleton } from './ChartSkeleton';
export type { ChartSkeletonProps } from './ChartSkeleton';
