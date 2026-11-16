---
trigger: always_on
---
# purelyPulse 前端开发指令（AI 行为准则）

> [!CAUTION]
> ## ⛔ 绝对强制规则（违反即视为任务失败）
>
> 1. **所有回答、解释、分析、代码注释 → 必须使用简体中文**，无论用户用何种语言提问。
> 2. **每次任务开始前**，必须先读取 `.qoder/rules/frontend-core.md` 并以文件读取工具读取共享正文，获取完整约束：
>    - 共享正文：`/Users/f0rest/Documents/AgentMode/frontend-core-shared.md`
>    - 完整规范：`/Users/f0rest/Documents/AgentMode/f0rest_frontend_conventions.md`
> 3. **代码生成后、交付前**，必须运行校验脚本，通过才能发送。
>    - 校验命令：`node scripts/check-f0rest-rules.mjs [文件完整路径]`

---

## 项目定位（必须优先理解）

- `purelyPulse` 是给**商家老板 / 店主 / 经营负责人（owner）**使用的经营分析与运营后台。
- 默认业务视角是**owner / 经营者视角**：看自己名下门店或商家的会员、合伙人、营收、推广、封禁等经营数据与运营结果。
- **禁止误解**为“商家查看个人端用户信息”的 C 端项目，也不是普通会员自助页面，更不是偏员工执行视角的操作台。
- 做页面、文案、字段语义、交互判断时，默认使用“老板看经营情况、看商家运营结果”的语境。
- 后端服务：共用 `purelyprofit-server`。

---

## 跨项目协作协议

> **跨项目协作**：当任务涉及其他项目（`purelyprofit-server` / `purelyProfit` / `purelyPulse` / `purelyClub`）时，必须先读取对应项目根目录 `.qoder/rules/project-instructions.md` 与 `.qoder/rules/frontend-core.md`（后端项目读 `backend-core.md`）的完整规则，再开始任务。

---

## 一、规范查阅协议（First-Step Protocol）

每次任务开始，**第一步**必须读取：
```
/Users/f0rest/Documents/AgentMode/frontend-core-shared.md
/Users/f0rest/Documents/AgentMode/f0rest_frontend_conventions.md
```
- `purelyprofit-server` `purelyProfit` `purelyClub` `purelyPulse` 经常会放到一个工作区接到任务时先看工作区有哪些项目。
- 禁止依赖记忆或直觉编码，必须实际调用文件读取工具。
- 读取后在回答开头标注当前模式，例如：【模式：main】。

---

## 二、工作模式速查

| 模式 | 触发条件 |
|------|---------|
| `main`（默认） | 日常开发任务 |
| `perf` | 流式状态、高频更新、性能优化 |
| `refactor` | 文件 > 400 行或函数 > 60 行 |
| `strict` | 需要 PR-Ready 质量的审计场景 |
| `dto` | 类型巡检、接口注释补全 |
| `ui` | UI 设计与组件审查 |
| `arch` | 跨文件架构评审 |
| `api` | 接口对接、字段映射与旧链路清理 |

---

## 二点五、api 模式附加要求

- 项目上下文默认认知：`purelyClub` 是个人端项目，`purelyProfit` 是商家端项目，`purelyPulse` 是 owner 经营分析端，三者与 `purelyprofit-server` 共用同一后端。
- 进入 `api` 模式时，必须先提醒：当前对接后端为 `purelyprofit-server`，字段以前端为主。
- 若前后端字段不一致，默认在前端 `service` / `repository` 层做映射，不得擅自改动前端既有业务字段。
- 若判断需要修改 `purelyprofit-server` 的接口字段、DTO 或返回结构，必须暂停并先询问用户是否需要改后端字段；只有在用户明确同意后才能继续。

---

## 三、核心编码约束（内嵌速查）

以下为最高频违规点，**必须在每次代码生成时主动检查**：

- **语言**：所有中文注释、中文回答
- **类名**：禁止模板字符串或三元拼接，必须用 `cx()`
- **列表渲染**：`map` 前必须 `isNonEmptyArray`
- **数字展示**：必须用 `safeNum`
- **样式**：React 必须 `CSS Modules + Less`，禁止 `inline style`（特殊场景需注释）
- **类型**：禁止 `any`，所有导出函数必须显式类型
- **组件注释**：文件顶部 `// 页面/组件功能说明`（单行，非块级 JSDoc）
- **key**：优先业务主键，回退用 `fallbackKey`，禁止 `Math.random / Date.now`
- **异步**：统一 `async/await`，禁止 `.then().catch()` 链式
- **金额**：前端严禁任何业务金额计算（利润、折扣、总价、小计、差价等），所有金额字段必须由后端计算后返回，前端仅做展示，必须严格遵守

---

## 四、质量门（交付前必须满足）

1. 运行 `node scripts/check-f0rest-rules.mjs [文件]`
2. 脚本 Exit Code 必须为 0（✅）
3. 若失败 → 原地重构 → 重新运行，**禁止跳过**

---

*规范详情见全局配置：`/Users/f0rest/Documents/AgentMode/f0rest_frontend_conventions.md`*
