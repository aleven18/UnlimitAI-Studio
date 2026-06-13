# UnlimitAI 全项目集成计划

> **For Hermes:** 使用 subagent-driven-development 逐 Task 执行。

**目标：** 以 UnlimitAI Studio 为统一入口，将散落的 5 个项目（home-ai-hub / ai-smart-band / ai-smart-home-deploy / ai-virtual-human-research / COG Second Brain）的能力全部整合进一个可交付的桌面产品。

**架构：** UnlimitAI Studio（Electron + React + R3F）作为主应用壳，通过左侧 Sidebar 导航切换功能模块。每个子项目作为独立 Page 或 Mini App 嵌入。后端服务统一由 Docker Compose 管理，通过 IPC/HTTP API 与前端通信。

**技术栈：** Electron 41 + React 19 + Three.js/R3F + @cherrystudio/ui + FastAPI + PostgreSQL + Redis + Docker Compose

---

## 📊 现状全景

| 项目 | 路径 | 技术栈 | 完成度 | 核心能力 |
|------|------|--------|--------|----------|
| **UnlimitAI Studio** | ~/Projects/UnlimitAI-Studio | Electron+React+R3F | 95% | AI 聊天/Agent/MCP/漫剧/Office/知识库/笔记/翻译/绘画 |
| **home-ai-hub** | ~/Projects/home-ai-hub | Express+Vue3+VRM+飞书 | 70% | 智能家居控制+虚拟人「玲珑」+飞书集成 |
| **ai-smart-band** | ~/Projects/ai-smart-band | FastAPI+React+TFLite | 75% | 健康数据采集/分析/可视化/5个AI模型 |
| **ai-smart-home-deploy** | ~/Projects/ai-smart-home-deploy | Docker Compose | 60% | 统一部署(PostgreSQL+Redis+health-api) |
| **ai-virtual-human-research** | ~/Projects/ai-virtual-human-research | — | 0% | 空目录，可删除 |
| **COG Second Brain** | ~/Documents/COG-second-brain | Obsidian+Git | 80% | 个人知识管理 |

## 🏗️ 集成架构

```
┌─────────────────────────────────────────────────────────────┐
│                    UnlimitAI Studio (Electron)                │
│  ┌──────────┐  ┌─────────────────────────────────────────┐  │
│  │ Sidebar  │  │              Page Router                 │  │
│  │          │  │  ┌──────────┐ ┌──────────┐ ┌─────────┐  │  │
│  │ 🏠 Home  │  │  │ AI Chat  │ │ AI Agent │ │ AI 漫剧  │  │  │
│  │ 💬 Chat  │  │  └──────────┘ └──────────┘ └─────────┘  │  │
│  │ 🤖 Agent │  │  ┌──────────┐ ┌──────────┐ ┌─────────┐  │  │
│  │ 🎬 Drama │  │  │ AI Office│ │ 知识库    │ │ 笔记    │  │  │
│  │ 🏢 Office│  │  └──────────┘ └──────────┘ └─────────┘  │  │
│  │ 📚 KB    │  │  ┌──────────┐ ┌──────────┐ ┌─────────┐  │  │
│  │ 📝 Notes │  │  │ 健康中心 │ │ 智能家居  │ │ 迷你应用 │  │  │
│  │ 🏥 Health│  │  │ ←band    │ │ ←hub     │ │         │  │  │
│  │ 🏠 Smart │  │  └──────────┘ └──────────┘ └─────────┘  │  │
│  │ ⚙️ Setup │  │                                         │  │
│  └──────────┘  └─────────────────────────────────────────┘  │
│                         │ IPC / HTTP API                     │
│  ┌─────────────────────────────────────────────────────────┐│
│  │              Docker Compose Backend Services            ││
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐ ││
│  │  │PostgreSQL│ │  Redis   │ │Health API│ │ Home Hub  │ ││
│  │  │   :5432  │ │  :6379   │ │  :8000   │ │  :3001    │ ││
│  │  └──────────┘ └──────────┘ └──────────┘ └───────────┘ ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

---

## Phase 0: 清理与准备（1 天）

### Task 0.1: 删除空项目
**Objective:** 清理无价值的空目录

**Files:**
- 删除: `~/Projects/ai-virtual-human-research/`（空目录，0 文件）

**Step 1: 确认目录为空**
```bash
find ~/Projects/ai-virtual-human-research -type f | wc -l
# Expected: 0
```

**Step 2: 删除**
```bash
rm -rf ~/Projects/ai-virtual-human-research
```

**Step 3: 更新收尾计划文档**

---

### Task 0.2: 各项目 Git 初始化
**Objective:** 为未纳入版本管理的项目创建 Git 仓库

**Step 1: 初始化**
```bash
cd ~/Projects/ai-smart-band && git init && git add -A && git commit -m "init: ai-smart-band project"
cd ~/Projects/ai-smart-home-deploy && git init && git add -A && git commit -m "init: smart home deployment"
cd ~/Projects/home-ai-hub && git init && git add -A && git commit -m "init: home-ai-hub project"
```

**Step 2: 创建 GitHub 仓库并推送**
```bash
gh repo create UnlimitAI/ai-smart-band --private --source=~/Projects/ai-smart-band --push
gh repo create UnlimitAI/smart-home-deploy --private --source=~/Projects/ai-smart-home-deploy --push
```

---

### Task 0.3: 统一项目组织
**Objective:** 创建顶层 UnlimitAI monorepo 结构说明

**Files:**
- 创建: `~/Projects/UnlimitAI-Studio/docs/project-integration.md`

**内容:**
- 项目关系图
- 共享依赖表
- API 接口清单
- 部署架构说明

---

## Phase 1: 健康中心集成（3 天）

> **优先级最高** — ai-smart-band 已有 75% 完成度，FastAPI 后端已就绪，只需要做前端集成

### Task 1.1: Docker Compose 统一后端
**Objective:** 启动 PostgreSQL + Redis + Health API

**Files:**
- 修改: `~/Projects/ai-smart-home-deploy/docker-compose.yml`

**Step 1: 验证现有 docker-compose**
```bash
cd ~/Projects/ai-smart-home-deploy
docker compose config  # 验证配置
```

**Step 2: 启动服务**
```bash
cp .env.example .env  # 配置密码
docker compose up -d postgres redis health-api
```

**Step 3: 验证服务健康**
```bash
curl http://localhost:8000/health  # Health API
docker compose ps                   # 所有服务 running
```

---

### Task 1.2: US 健康中心页面骨架
**Objective:** 在 US 中创建 Health Center 页面路由

**Files:**
- 创建: `src/renderer/pages/health/HealthPage.tsx`
- 创建: `src/renderer/pages/health/components/` 目录
- 修改: Sidebar 导航添加健康中心入口
- 修改: Router 添加 `/health` 路由

**Step 1: 创建页面骨架**
```tsx
// HealthPage.tsx — 健康数据仪表板
// 子模块：
//   - HealthDashboard — 总览（今日步数/心率/睡眠/卡路里）
//   - HeartRateChart — 心率趋势图（recharts）
//   - SleepAnalysis — 睡眠分析（深睡/浅睡/REM）
//   - ActivityTracker — 运动记录
//   - HealthAlerts — 异常告警（AI 模型检测）
//   - AIHealthAdvisor — AI 营养师/运动建议
```

**Step 2: 添加 Sidebar 入口**
- 在 Sidebar 中添加 "🏥 健康中心" 导航项
- 图标：`Heart` from lucide-react
- 路由：`/health`

**Step 3: 添加路由**
```tsx
{ path: '/health', element: <HealthPage /> }
```

**Step 4: 验证**
```bash
npx tsc --noEmit  # 无错误
```

---

### Task 1.3: Health API IPC 桥接
**Objective:** US 通过 IPC 连接 Health API 后端

**Files:**
- 创建: `src/main/services/health/HealthBridgeService.ts`
- 创建: `src/preload/health.ts`
- 创建: `src/renderer/services/healthApi.ts`

**Step 1: Main 进程 — Health Bridge Service**
```typescript
// 职责：
//   - 连接 docker 中的 Health API (localhost:8000)
//   - IPC handlers: health:getDashboard, health:getHeartRate, health:getSleep, etc.
//   - WebSocket 实时数据推送
```

**Step 2: Preload 暴露 API**
```typescript
window.api.health = {
  getDashboard: () => ipcRenderer.invoke('health:getDashboard'),
  getHeartRate: (range) => ipcRenderer.invoke('health:getHeartRate', range),
  // ...
}
```

**Step 3: Renderer 服务层**
```typescript
// healthApi.ts — 封装 window.api.health 调用
// + Zustand store: useHealthStore
```

**Step 4: 验证**
```bash
npx tsc --noEmit
```

---

### Task 1.4: 健康仪表板 UI
**Objective:** 实现核心健康数据可视化

**Files:**
- 创建: `src/renderer/pages/health/components/HealthDashboard.tsx`
- 创建: `src/renderer/pages/health/components/HeartRateChart.tsx`
- 创建: `src/renderer/pages/health/components/SleepAnalysis.tsx`
- 创建: `src/renderer/pages/health/components/ActivityTracker.tsx`

**组件清单：**

| 组件 | 功能 | 数据源 |
|------|------|--------|
| `HealthDashboard` | 总览卡片（步数/心率/睡眠/卡路里） | Health API `/dashboard` |
| `HeartRateChart` | 24h/7d/30d 心率折线图 | Health API `/heart-rate` |
| `SleepAnalysis` | 睡眠阶段柱状图 | Health API `/sleep` |
| `ActivityTracker` | 运动记录列表+周统计 | Health API `/activity` |
| `HealthAlerts` | AI 异常检测告警 | Health API `/alerts` |
| `AIHealthAdvisor` | AI 营养师/运动建议对话 | 复用 US 现有 AI Chat |

**技术选型：**
- 图表：复用 ai-smart-band/desktop 已用的 `recharts`
- UI 组件：`@cherrystudio/ui`（Card, Badge, Tabs 等）
- 动画：`framer-motion`

---

### Task 1.5: AI 健康顾问
**Objective:** 复用 US 的 AI Chat 能力，添加健康上下文

**Files:**
- 创建: `src/renderer/pages/health/components/AIHealthAdvisor.tsx`

**Step 1: 定义健康顾问 System Prompt**
```markdown
你是 UnlimitAI Studio 的 AI 健康顾问。基于用户的：
- 今日健康数据（步数、心率、睡眠、卡路里）
- 历史趋势
- AI 模型检测到的异常

提供个性化的运动建议、营养方案和健康提醒。
```

**Step 2: 注入健康上下文**
- 每次对话自动附加最近 7 天健康数据作为上下文
- 异常告警时主动推送建议

---

## Phase 2: 智能家居集成（3 天）

> **核心迁移** — home-ai-hub 的能力迁移到 US，然后归档原项目

### Task 2.1: 智能家居页面骨架
**Objective:** 在 US 中创建 Smart Home 页面

**Files:**
- 创建: `src/renderer/pages/smart-home/SmartHomePage.tsx`
- 创建: `src/renderer/pages/smart-home/components/`
- 修改: Sidebar + Router

**组件清单：**

| 组件 | 功能 | 数据源 |
|------|------|--------|
| `SmartHomeDashboard` | 房间概览+设备状态 | Home Assistant API |
| `DeviceCard` | 单设备控制（灯/开关/传感器） | HA WebSocket |
| `RoomView` | 按房间分组 | 本地状态 |
| `AutomationPanel` | 自动化规则编辑 | HA API |
| `EnergyMonitor` | 能耗统计图表 | HA API |
| `VoiceControl` | 语音控制面板 | 本地 STT+TTS |

---

### Task 2.2: Home Assistant API IPC 桥接
**Objective:** US 连接 Home Assistant 实例

**Files:**
- 创建: `src/main/services/smarthome/HomeAssistantBridge.ts`
- 创建: `src/preload/smarthome.ts`
- 创建: `src/renderer/services/haApi.ts`

**迁移来源：** `~/Projects/home-ai-hub/backend/services/homeassistant.ts`

**Step 1: 迁移 HA 连接逻辑**
- WebSocket 长连接
- 设备状态订阅
- 服务调用（开灯/关灯/调温等）

**Step 2: IPC handlers**
```typescript
// ha:getDevices, ha:callService, ha:subscribeEvents
```

**Step 3: Settings 页面添加 HA 配置**
- HA URL + Long-Lived Access Token
- 在 `src/renderer/pages/settings/` 添加 Smart Home 设置项

---

### Task 2.3: 设备控制 UI
**Objective:** 实现设备控制卡片和房间视图

**Files:**
- 创建: `src/renderer/pages/smart-home/components/DeviceCard.tsx`
- 创建: `src/renderer/pages/smart-home/components/RoomView.tsx`
- 创建: `src/renderer/pages/smart-home/components/AutomationPanel.tsx`

**UI 设计：**
- 每个设备一张卡片（@cherrystudio/ui Card）
- 灯光：色相环+亮度滑块
- 开关：Toggle
- 传感器：实时数值显示
- 恒温器：温度调节圆盘

---

### Task 2.4: 迁移「玲珑」虚拟人到 AI Office
**Objective:** 将 home-ai-hub 的 VRM 玲珑角色和 personality 迁移到 US AI Office

**Files:**
- 迁移: `~/Projects/home-ai-hub/frontend/avatar/` → US AI Office 已有 VRM 基础
- 迁移: `~/Projects/home-ai-hub/character/` → US AI Office 角色配置

**Step 1: 评估 VRM 引擎差异**

| 特性 | home-ai-hub (avatar) | UnlimitAI Studio (AI Office) |
|------|---------------------|------------------------------|
| 框架 | Vue 3 + @pixiv/three-vrm | React + R3F + @pixiv/three-vrm |
| LipSync | useLipSync (Web Audio) | useVRMLipSync (Web Audio) |
| 情绪 | 表情切换 | 表情+后处理 |
| 模型 | 玲珑 VRM | hikkyc2 + AvatarSample + MIMIC |

**Step 2: 迁移角色定义**
- `character/linglong.yaml` → US 的 Assistant 配置（system prompt + skills）
- 玲珑的性格、技能、提示词作为预设 Assistant

**Step 3: VRM 模型注册**
- 将玲珑 VRM 模型放入 `src/renderer/public/vrm/`
- 在 VRM 模型选择器中添加「玲珑」选项

**Step 4: 归档 home-ai-hub**
```bash
cd ~/Projects/home-ai-hub
echo "Archived — core functionality migrated to UnlimitAI Studio" > README.md
git add -A && git commit -m "archive: migrated to UnlimitAI Studio"
```

---

## Phase 3: 统一部署（2 天）

### Task 3.1: 增强 Docker Compose
**Objective:** 统一管理所有后端服务

**Files:**
- 修改: `~/Projects/ai-smart-home-deploy/docker-compose.yml`

**服务清单：**

| 服务 | 镜像/构建 | 端口 | 状态 |
|------|----------|------|------|
| `postgres` | postgres:16-alpine | 5432 | ✅ 已有 |
| `redis` | redis:7-alpine | 6379 | ✅ 已有 |
| `health-api` | ai-smart-band/cloud | 8000 | ✅ 已有 |
| `home-hub-api` | home-ai-hub/backend | 3001 | 🆕 新增 |
| `ollama` | ollama/ollama | 11434 | 🆕 可选 |
| `open-webui` | ghcr.io/open-webui | 8080 | 🆕 可选 |

**Step 1: 添加 home-hub-api 服务**
```yaml
home-hub-api:
  build:
    context: ../home-ai-hub/backend/api
    dockerfile: Dockerfile
  container_name: smarthome-hub-api
  ports:
    - "3001:3001"
  depends_on:
    - postgres
    - redis
  networks:
    - smarthome-net
```

**Step 2: 统一环境变量**
```env
# .env — 统一配置
POSTGRES_PASSWORD=xxx
REDIS_URL=redis://redis:6379
HEALTH_API_URL=http://health-api:8000
HOME_HUB_API_URL=http://home-hub-api:3001
HA_URL=http://192.168.x.x:8123
HA_TOKEN=xxx
```

**Step 3: 一键启动**
```bash
docker compose up -d  # 启动所有服务
docker compose ps      # 验证
```

---

### Task 3.2: US 连接管理器
**Objective:** US 设置页面统一管理所有后端连接

**Files:**
- 创建: `src/renderer/pages/settings/ConnectionSettings/`
- 修改: `src/renderer/pages/settings/SettingsPage.tsx`

**功能：**
- 后端服务状态监控（绿/黄/红）
- Docker Compose 服务管理（启动/停止/重启）
- 连接配置（URL + API Key）
- 自动发现局域网服务

---

### Task 3.3: 数据库统一
**Objective:** PostgreSQL 作为统一数据存储

**Files:**
- 修改: `~/Projects/ai-smart-home-deploy/init-db.sql`

**Schema 设计：**
```sql
-- 共享用户表
CREATE TABLE users (...);

-- 健康数据（ai-smart-band）
CREATE SCHEMA health;
CREATE TABLE health.heart_rate (...);
CREATE TABLE health.sleep (...);
CREATE TABLE health.activity (...);

-- 智能家居（home-ai-hub）
CREATE SCHEMA smarthome;
CREATE TABLE smarthome.devices (...);
CREATE TABLE smarthome.automations (...);

-- US 核心数据（Electron local storage 已有，可选迁移）
```

---

## Phase 4: 知识管理集成（1 天）

### Task 4.1: COG Vault ↔ US 双向同步
**Objective:** US 笔记模块与 Obsidian Vault 互通

**Files:**
- 修改: `src/renderer/pages/notes/` — 添加 COG 同步

**方案：**
1. US Notes 模块直接读写 COG Vault 目录（`~/Documents/COG-second-brain/`）
2. Electron main 进程提供文件系统 IPC
3. Obsidian 负责可视化编辑，US 负责 AI 增强写作

**功能：**
- 在 US 中打开/编辑 Vault 笔记（Markdown 编辑器）
- AI 辅助写作（摘要/扩写/改写/翻译）
- 自动链接建议（双向链接）
- 每日笔记模板

---

## Phase 5: AI Office 增强（2 天）

### Task 5.1: 统一虚拟人管理
**Objective:** AI Office 支持多角色切换+自定义角色

**Files:**
- 创建: `src/renderer/pages/ai-office/components/VirtualCharacterManager.tsx`
- 修改: VRM 模型加载逻辑

**功能：**
- 角色 Marketplace（玲珑/Assistant/自定义上传）
- 角色属性编辑（性格/技能/语音/外观）
- 角色间切换（无缝过渡动画）

---

### Task 5.2: 语音交互整合
**Objective:** AI Office 支持语音对话

**Files:**
- 创建: `src/renderer/pages/ai-office/components/VoiceChat.tsx`
- 整合: STT (Whisper) + TTS + VRM LipSync

**架构：**
```
用户语音 → Web Speech API/Whisper → 文本 → AI Chat → 回复文本 → TTS → VRM LipSync 动画
```

**迁移来源：** `~/Projects/home-ai-hub/backend/services/stt.ts` + `tts.ts`

---

## Phase 6: 收尾与发布（2 天）

### Task 6.1: 全局 i18n 补全
**Objective:** 所有新模块支持中英双语

**Files:**
- 修改: `src/renderer/i18n/` 下所有语言文件

---

### Task 6.2: 性能优化
**Objective:** 确保集成后启动速度和内存占用可控

**验证指标：**
- 冷启动 < 5s
- 内存占用 < 500MB
- Docker 服务全部启动 < 30s
- 页面切换 < 200ms

---

### Task 6.3: 文档与发布
**Objective:** 编写用户文档和部署指南

**Files:**
- 创建: `docs/deployment-guide.md`
- 创建: `docs/user-guide.md`
- 创建: `docs/api-reference.md`

---

## 📅 时间表

| Phase | 任务 | 天数 | 依赖 |
|-------|------|------|------|
| **Phase 0** | 清理与准备 | 1 天 | 无 |
| **Phase 1** | 健康中心集成 | 3 天 | Phase 0 |
| **Phase 2** | 智能家居集成 | 3 天 | Phase 0 |
| **Phase 3** | 统一部署 | 2 天 | Phase 1 + 2 |
| **Phase 4** | 知识管理集成 | 1 天 | Phase 0 |
| **Phase 5** | AI Office 增强 | 2 天 | Phase 2 |
| **Phase 6** | 收尾发布 | 2 天 | Phase 3 + 4 + 5 |
| **总计** | — | **14 天** | — |

## 🔀 并行策略

```
Day 1:  Phase 0 (清理) → 完成
Day 2-4: Phase 1 (健康) ║ Phase 2 (智能家居) ║ Phase 4 (知识) — 三线并行
Day 5-6: Phase 3 (部署) ║ Phase 5 (AI Office) — 两线并行  
Day 7:  Phase 6 (收尾)
```

实际可压缩到 **7 个工作日**（利用多 Agent 并行）。

## ⚠️ 风险与注意事项

1. **Docker 依赖** — 用户需要安装 Docker Desktop，首次启动需要下载镜像
2. **Home Assistant** — 需要用户自己有 HA 实例，没有则智能家居模块不可用
3. **VRM 模型版权** — 自定义上传的 VRM 模型需注意版权
4. **antd 迁移** — 新模块必须使用 `@cherrystudio/ui`，禁止引入 antd
5. **品牌一致** — 所有用户可见文字必须使用 "UnlimitAI Studio"
6. **i18n** — 所有用户可见字符串必须通过 i18next

## 📦 最终交付物

1. **UnlimitAI Studio v2.0** — 集成所有功能的一体化桌面应用
2. **Docker Compose 配置** — 一键启动所有后端服务
3. **用户文档** — 安装/配置/使用指南
4. **API 文档** — 所有后端 API 接口说明
5. **GitHub 组织** — UnlimitAI 组织下统一管理所有仓库
