# UnlimitAI Studio 项目健康检查报告

> 检查日期: 2026-06-10 | 基于实际代码扫描

## 概览

| 维度 | 状态 | 说明 |
|------|------|------|
| 代码质量 | ⚠️ 中等 | 188 个 TODO/FIXME、100 个 @ts-ignore、623 个 `any` |
| 性能 | 🔴 需改进 | Renderer bundle 79M、多个超大 vendor chunk |
| 构建 | ✅ 良好 | 未发现严重构建问题 |
| 测试覆盖 | ⚠️ 中等 | 部分页面零测试，main services 仅 50% 覆盖 |
| 依赖健康 | 🔴 需改进 | @langchain/community 已 Deprecated，大量过时依赖 |
| 项目结构 | ⚠️ 中等 | screenshots 在 git 中、v2-refactor-temp 未清理 |

---

## P0 — 高优先级（影响性能/安全/稳定性）

### P0-1: Renderer Bundle 过大（总计 79MB）
- **问题描述**: Renderer 构建 JS 资产总计 ~79MB，包含多个超大 vendor chunk
- **影响范围**: 应用启动速度、内存占用、用户下载/更新体积
- **涉及文件**: `out/renderer/assets/` 目录
- **关键数据**:
  | Chunk | 大小 | 说明 |
  |-------|------|------|
  | TabsContext | 5.9MB | 包含大量动态 import 映射，疑为主路由 chunk |
  | vendor-shikijs | 9.4MB | 代码高亮引擎，全部语言打包 |
  | vendor-antd | 4.9MB | antd 组件库（部分组件仍在使用） |
  | i18n | 4.0MB | 翻译文件全量加载 |
  | vendor-mathjax | 2.3MB | 数学公式渲染 |
  | vendor-diagrams | 2.3MB | 图表渲染 |
  | vendor-ai-sdk | 2.2MB | AI SDK |
  | vendor-codemirror | 2.2MB | 代码编辑器 |
  | vendor-react-three | 1.9MB | 3D 渲染 |
  | vendor-mux | 1.6MB | 视频播放 |
- **建议修复**:
  1. **shikijs (9.4MB)**: 实现按需加载语言包，使用 dynamic import 延迟加载非默认语言
  2. **TabsContext (5.9MB)**: 作为主路由 chunk，应拆分为更细粒度的路由懒加载
  3. **i18n (4.0MB)**: 实现按语言 lazy loading，仅加载当前语言包
  4. **vendor-antd (4.9MB)**: 确认是否仍依赖 antd（代码中 grep 为 0 处 import），若是遗留则彻底移除
  5. **vendor-mux/vendor-react-three**: 这些功能非核心路径，应 lazy load

### P0-2: @langchain/community 已 Deprecated
- **问题描述**: `@langchain/community` 在 npm 上标记为 Deprecated，且版本已过时
- **影响范围**: `src/main/knowledge/embedjs/embeddings/VoyageEmbeddings.ts`
- **涉及文件**: `package.json`（第 199 行）、`src/main/knowledge/embedjs/embeddings/VoyageEmbeddings.ts`
- **建议修复**:
  1. 将 `VoyageEmbeddings` 迁移至 `@langchain/community` 的替代包（如直接使用 Voyage AI SDK）
  2. 或升级到 `@langchain/community` 推荐的替代方案

### P0-3: node_modules 体积 3.5GB
- **问题描述**: 项目 `node_modules` 总大小 3.5GB，lockfile 31,256 行
- **影响范围**: 开发环境磁盘、CI 构建速度
- **涉及文件**: `node_modules/`、`pnpm-lock.yaml`
- **建议修复**:
  1. 审查并移除未使用的依赖
  2. 运行 `pnpm dedupe` 减少重复依赖
  3. 将大型可选依赖（如 `@libsql/*` 多平台二进制）标记为 `optional`

---

## P1 — 中优先级（影响可维护性/代码质量）

### P1-1: 188 个 TODO/FIXME 标记
- **问题描述**: 代码中存在 188 个 TODO/FIXME/HACK/XXX 标记，大量标记 v2 重构任务
- **影响范围**: 代码可读性、技术债务追踪
- **关键热点**:
  - `src/renderer/config/models/reasoning.ts` — 6 个 TODO
  - `src/renderer/store/migrate.ts` — 多个迁移相关
  - `src/renderer/aiCore/` — 多个架构 TODO
  - `src/renderer/pages/` — 各页面零散 TODO
- **建议修复**:
  1. 将有价值的 TODO 转为 GitHub Issues 并链接
  2. 删除已完成/过时的 TODO 注释
  3. v2 重构相关的 TODO 统一标注 `v2-refactor` label

### P1-2: 100 个 @ts-ignore + 62 个 @ts-expect-error
- **问题描述**: 代码中 162 处类型安全绕过，部分注释说明"暂时保留"
- **影响范围**: 类型安全、重构风险
- **关键热点**:
  - `src/renderer/store/migrate.ts` — 15+ 个 @ts-ignore（迁移代码）
  - `src/renderer/components/RichEditor/extensions/codeBlockShiki/shikijsPlugin.ts` — 7 个
  - `src/renderer/pages/home/Inputbar/Inputbar.tsx` — 多个
- **建议修复**:
  1. `store/migrate.ts`: 为迁移数据定义明确的 intermediate type
  2. `shikijsPlugin.ts`: 使用 ProseMirror 正确类型定义
  3. 其他: 逐步将 `@ts-ignore` 替换为 `@ts-expect-error` 并修复

### P1-3: 623 处 `any` 类型使用
- **问题描述**: 非测试文件中有 623 处 `: any` 或 `as any`
- **影响范围**: 类型安全丧失、IDE 提示降级
- **建议修复**: 优先处理 `ChatFlowHistory.tsx`（多处 `// FIXME: no any plz`）和公共 API

### P1-4: 多个页面模块零测试覆盖
- **问题描述**: 19 个页面模块中 9 个没有任何测试
- **影响范围**: 回归风险
- **零测试页面**:
  | 页面 | 组件数 | 说明 |
  |------|--------|------|
  | comic-drama | 26 | 漫画/剧情功能，完全无测试 |
  | health | 6 | 健康检查面板，无测试 |
  | history | 5 | 历史记录，无测试 |
  | notes | 10 | 笔记功能，无测试 |
  | files | 3 | 文件管理，无测试 |
  | smart-home | 3 | 智能家居，无测试 |
  | store | 6 | 商店，无测试 |
  | openclaw | 2 | 无测试 |
  | launchpad | 1 | 无测试 |
- **低测试覆盖页面**:
  - agents: 1 测试 / 41 组件（2.4%）
  - home: 28 测试 / 157 组件（17.8%）
  - settings: 62 测试 / 155 组件（40%）
- **建议修复**: 优先为 agents、comic-drama、history 页面添加核心逻辑测试

### P1-5: Main Services 测试覆盖率仅 ~50%
- **问题描述**: 257 个非测试 service 文件中仅 130 个有对应测试
- **影响范围**: 主进程服务稳定性
- **无测试的关键服务**:
  - `src/main/services/FileStorage.ts`（1196 行，无测试）
  - `src/main/services/KnowledgeService.ts`
  - `src/main/services/NotificationService.ts`
  - `src/main/services/VersionService.ts`
  - `src/main/services/file/FileManager.ts`（1106 行，无测试）
  - `src/main/services/mcp/McpService.ts`（1210 行，无测试）
- **建议修复**: 优先为 FileManager、McpService、FileStorage 添加单元测试

### P1-6: packages/mcp-trace 和 extension-table-plus 零测试
- **问题描述**: `packages/mcp-trace` 和 `packages/extension-table-plus` 完全没有测试文件
- **影响范围**: 内部包质量保证
- **建议修复**: 为核心导出函数添加基础单元测试

### P1-7: console.log 残留（非注释非测试 4 处实际调用）
- **问题描述**: 排除注释、文档示例和测试后，仍有实际 `console.log` 调用
- **影响范围**: 违反项目规范（应使用 `loggerService`）
- **涉及文件**:
  - `src/renderer/services/LoggerService.ts`（第 42、55 行）— Logger 本身使用 console.log 是合理的
  - `src/renderer/config/promptsCodeMode.ts`（第 58 行）— 示例代码中的 console.log
- **建议修复**: `promptsCodeMode.ts` 中的是 prompt 模板内容，无需修改。LoggerService 中的是底层实现，合理

### P1-8: 超大源文件（>1000 行非测试文件）
- **问题描述**: 多个核心文件过大，难以维护
- **影响范围**: 代码可读性、review 困难
- **关键文件**:
  | 文件 | 行数 | 建议 |
  |------|------|------|
  | `src/renderer/store/migrate.ts` | 3,439 | 拆分为按版本的独立迁移模块 |
  | `src/renderer/store/thunk/messageThunk.ts` | 2,290 | 按功能拆分 thunk |
  | `src/renderer/config/models/default.ts` | 2,091 | 考虑数据驱动配置 |
  | `src/main/core/window/WindowManager.ts` | 1,677 | 拆分窗口生命周期管理 |
  | `src/main/core/job/JobManager.ts` | 1,511 | 拆分作业类型处理 |
  | `src/main/services/selection/SelectionService.ts` | 1,496 | 拆分选区处理逻辑 |
  | `src/main/services/CodeCliService.ts` | 1,449 | 拆分 CLI 交互逻辑 |
  | `src/main/services/LegacyBackupManager.ts` | 1,413 | v2 迁移完成后可删除 |
  | `src/renderer/config/providers.ts` | 1,374 | 数据驱动化 |
  | `src/renderer/pages/settings/McpSettings.tsx` | 1,332 | 拆分子组件 |
  | `src/main/services/mcp/McpService.ts` | 1,210 | 拆分 MCP 功能模块 |
  | `src/preload/index.ts` | 1,059 | 354 个 IPC 暴露，应按模块拆分 |

---

## P2 — 低优先级（改善工程效率/规范性）

### P2-1: 大量过时的直接依赖
- **问题描述**: 多个依赖版本显著落后于最新版
- **影响范围**: 缺失安全修复、新功能
- **关键过时依赖**:
  | 包 | 当前 | 最新 | 备注 |
  |---|------|------|------|
  | `@napi-rs/canvas` | 0.1.97 | 1.0.0 | 主版本升级 |
  | `@libsql/client` | 0.15.15 | 0.17.3 | 多个版本落后 |
  | `lucide-react` | 0.525.0 | 1.17.0 | 主版本升级 |
  | `code-inspector-plugin` | 0.20.17 | 1.5.3 | 主版本升级 |
  | `adm-zip` | 0.4.16 | 0.5.17 | 次版本升级 |
  | `katex` | 0.16.40 | 0.17.0 | 次版本升级 |
  | `react-spinners` | 0.14.1 | 0.17.0 | 多版本落后 |
  | `@langchain/textsplitters` | 0.1.0 | 1.0.1 | 主版本升级 |
  | `ai` | 6.0.143 | 6.0.199 | 多个补丁版本落后 |
  | 多个 `@ai-sdk/*` 包 | — | — | 普遍落后 10-30 个版本 |
- **建议修复**: 分批升级，优先处理 `@napi-rs/canvas`（1.0 breaking change）、`lucide-react`（主版本）、`@libsql/client`。注意 `patches/` 目录中有 25 个自定义 patch，升级后需重新验证

### P2-2: Screenshots 目录被 Git 跟踪（2.1MB）
- **问题描述**: `screenshots/` 目录包含 21 张 PNG 图片和 1 个 QA 结果 JSON，被 Git 跟踪
- **影响范围**: 仓库体积
- **涉及文件**: `screenshots/` (21 个文件, 2.1MB)
- **建议修复**: 
  1. 将 `screenshots/` 加入 `.gitignore`
  2. 从 Git 历史中移除（如需要）

### P2-3: v2-refactor-temp 目录未清理
- **问题描述**: `v2-refactor-temp/` 包含 63 个文件，属于 v2 重构临时文档和工具
- **影响范围**: 仓库杂乱
- **建议修复**: v2 重构完成后清理此目录

### P2-4: 生成文件未在 .gitignore 中
- **问题描述**: `packages/ui/src/components/icons/providers/` 下的超大生成文件被 Git 跟踪
  - `aionlabs/light.tsx` — 12,402 行
  - `abacus/light.tsx` — 2,810 行
- **影响范围**: Git diff 噪音、仓库体积
- **建议修复**: 将生成文件加入 `.gitignore`，在 CI/构建时生成

### P2-5: 25 个自定义 Patch 文件
- **问题描述**: `patches/` 目录包含 25 个自定义 patch（共 2,080 行）
- **影响范围**: 依赖升级困难、维护负担
- **关键大 patch**:
  - `tesseract.js` — 348 行
  - `ollama-ai-provider` — 217 行
  - `ai@6.0.143` — 168 行
  - `@openrouter/ai-sdk-provider` — 164 行
  - `@ai-sdk/openai-compatible` — 260 行
- **建议修复**: 
  1. 优先向上游提交 PR 消除 patch
  2. 每次依赖升级后验证 patch 是否仍然适用

### P2-6: resources/vrm 包含 4 个 VRM 模型文件（73MB）
- **问题描述**: `resources/vrm/` 包含 4 个 VRM 3D 模型文件，总计 73MB
- **影响范围**: 应用安装包体积
- **建议修复**: 
  1. 考虑首次使用时按需下载
  2. 或提供精简版模型

### P2-7: ESLint 配置文件过大（496 行）
- **问题描述**: `eslint.config.mjs` 有 496 行
- **影响范围**: 配置维护复杂度
- **建议修复**: 按规则类别拆分为多个配置文件

### P2-8: Node.js 版本要求不匹配
- **问题描述**: `package.json` 要求 `node >= 24.11.1`，但当前环境为 `v22.22.0`
- **影响范围**: 开发环境兼容性
- **建议修复**: 统一 Node.js 版本要求，或更新 `.nvmrc` / `.node-version`

---

## 统计摘要

| 指标 | 数值 |
|------|------|
| 源代码文件（src/） | 3,015 个 .ts/.tsx |
| 源代码文件（packages/） | 1,191 个 .ts/.tsx |
| TODO/FIXME/HACK 标记 | 188 个 |
| @ts-ignore 使用 | 100 个 |
| @ts-expect-error 使用 | 62 个 |
| `any` 类型使用 | 623 处 |
| 超大文件（>1000行，非测试） | 42 个 |
| Renderer bundle 总大小 | ~79 MB |
| node_modules 大小 | 3.5 GB |
| 自定义 patch 数量 | 25 个 |
| 测试文件数量 | ~748 个 |
| 零测试页面模块 | 9 / 19 |
| 过时直接依赖 | ~50+ 个 |
