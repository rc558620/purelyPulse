---
description: purelyPulse 前端规则入口：每次任务先读 CODEBUDDY.md，再按前端细则执行
alwaysApply: true
---

# purelyPulse · Trae 规则入口

## 适用范围（先判定任务归属）

- 本规则只对 `purelyPulse/`（owner 经营分析端）内的任务生效。
- 任务落在 `purelyprofit-server/` 时不走本链路，改为读取该项目的 `CODEBUDDY.md` 与 `.codebuddy/rules/backend-core/RULE.mdc`。
- 纯前端任务**不得**读取其他前端项目的 `CODEBUDDY.md` 代替本项目身份说明。

## 第一步（每次前端任务强制）

1. 用文件读取工具读取本项目根 `CODEBUDDY.md`（`purelyPulse/CODEBUDDY.md`），确认项目身份与业务视角，默认收敛在当前 owner 名下门店，禁止越权或串视角。
2. 读取 `.codebuddy/rules/frontend-core/RULE.mdc` 并按其执行；其中要求第一步读取共享正文 `/Users/f0rest/Documents/AgentMode/frontend-core-shared.md`，未读取前禁止编码。
3. 读取后在回答开头标注当前模式，例如：【模式：main】。路径失效或读取失败必须立即停下告知用户，禁止凭记忆或猜测继续。

## 前端任务不读后端（强制）

- 纯前端任务**禁止**加载 `/Users/f0rest/Documents/AgentMode/f0rest_backend_conventions.md` 全文，也不要读取 `purelyprofit-server` 的 `backend-core` 规则与实现源码。
- 仅当任务对接 `purelyprofit-server` 接口、涉及字段 / DTO / 返回结构 / 错误码 / 金额与时间戳口径时，按需只读后端规范的契约三节：第四节 Controller、第五节 DTO / Validation / Swagger、第十二节 异常处理。
- 需要修改后端字段 / DTO / 返回结构时，必须先停下并征得用户确认，禁止单方面改后端。
- 双端验收（`page-check`）任务例外：两侧规范都读，以 `/Users/f0rest/Documents/AgentMode/backend-modes/mode-page-check.md` 为准。

## 质量门

- 代码生成后、交付前运行 `node scripts/check-f0rest-rules.mjs [文件]`，Exit Code 必须为 0，失败则原地重构并重跑。
