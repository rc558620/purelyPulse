/**
 * 功能开关常量：全局唯一数据源。
 *
 * 与后端 `purelyprofit-server` 的 `newCustomerQuota.enabled`（环境变量
 * `NEW_CUSTOMER_QUOTA_ENABLED`）保持同口径：关闭期平台端不暴露新客额度入口、
 * 路由与「赠送 N 位新客」文案，但页面与组件代码全部保留，便于后续恢复。
 */

/**
 * 新客额度功能是否启用。
 *
 * false（当前）= 功能已下线：新客额度管理页路由不注册、首页快捷入口不展示、
 * 会员设置弹窗不再展示「赠送 N 位新客 / 新用户额度清零」文案
 * （后端关闭期已停止赠送与清零，展示会导致运营误判）。
 *
 * 恢复方式：把本常量改为 true，并同步把后端 `NEW_CUSTOMER_QUOTA_ENABLED` 设为 true。
 * ⚠️ 后端恢复前必须先处理历史口径：关闭期注册的 C 端用户没有消耗记录，
 * 会被全部判为新客并重新扣额度。
 */
export const NEW_CUSTOMER_QUOTA_ENABLED = false;

/**
 * 群发短信（短信余额与平台赠送）功能是否启用。
 *
 * false（当前）= 功能已下线：首页「群发短信」快捷入口不展示、群发短信管理页路由
 * 重定向到首页，但页面、组件与 service 代码全部保留，便于后续恢复。
 *
 * 恢复方式：把本常量改为 true，并同步把后端 `SMS_BROADCAST_ENABLED` 设为 true 重启后端。
 */
export const SMS_BROADCAST_ENABLED = false;
