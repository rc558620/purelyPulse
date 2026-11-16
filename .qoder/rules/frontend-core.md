---
description: purelyPulse 前端核心规范（每次任务强制读取共享正文，可关闭：Qoder 规则设置停用本文件）
trigger: always_on
---

# 前端核心规范 · purelyPulse

> 本规则默认生效（always_on），与 `.codebuddy/rules/frontend-core/RULE.mdc` 保持同一套「第一步读取」链路。

**第一步（强制）**：用文件读取工具读取共享正文，再按其要求继续：

```
/Users/f0rest/Documents/AgentMode/frontend-core-shared.md
```

- 项目身份与业务视角见项目根 `CODEBUDDY.md`（本项目是 owner / 老板 / 开发者使用的经营分析与运营后台，不是 C 端会员项目，也不是员工执行视角的操作台）。
- 未读取共享正文前，禁止开始编码。
- 读取后在回答开头标注当前模式，例如：【模式：main】。
- **路径失效兜底**：上述文件若读取失败（路径不存在 / 权限问题），必须立即告知用户并等待确认，**禁止**凭记忆或猜测继续编码。
- 跨项目协作：任务涉及 `purelyprofit-server` / `purelyProfit` / `purelyClub` 时，先读取对应项目根目录 `.qoder/rules/` 下的规则文件，再开始任务。
- 代码生成后、交付前运行 `node scripts/check-f0rest-rules.mjs [文件完整路径]`，Exit Code 必须为 0。
