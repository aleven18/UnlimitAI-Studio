# UnlimitAI 项目集成文档

> **最后更新:** 2026-06-10  
> **状态:** Phase 0 完成，Phase 1-6 待执行

## 项目关系图

```
                    ┌─────────────────────────────────────┐
                    │       UnlimitAI Studio (Electron)    │
                    │       ~/Projects/UnlimitAI-Studio     │
                    │       Git: CherryHQ/cherry-studio     │
                    └───────────┬─────────────────────────┘
                                │
              ┌─────────────────┼──────────────────────┐
              │                 │                      │
    ┌─────────▼──────┐  ┌──────▼───────┐  ┌──────────▼────────┐
    │  AI Smart Band │  │ Home AI Hub  │  │ Smart Home Deploy │
    │  ~/ai-smart-   │  │ ~/home-ai-   │  │ ~/ai-smart-home-  │
    │    band        │  │   hub        │  │   deploy           │
    │  Git: aleven18 │  │ Git: aleven18│  │ Git: aleven18      │
    └───────┬────────┘  └──────┬───────┘  └─────────┬─────────┘
            │                  │                     │
            │   ┌──────────────▼─────────────────────┘
            │   │  Docker Compose (统一后端)
            │   │  ├── PostgreSQL :5432
            │   │  ├── Redis :6379
            │   │  ├── Health API (FastAPI) :8000
            │   │  └── Home Hub API (Express) :3001
            │   └─────────────────────────────────────
            │
    ┌───────▼───────────────────────────────────────────┐
    │  COG Second Brain (Obsidian)                       │
    │  ~/Documents/COG-second-brain                      │
    │  直接文件系统访问，无需后端                           │
    └────────────────────────────────────────────────────┘
```

## 仓库清单

| 仓库 | GitHub URL | 可见性 | 状态 |
|------|-----------|--------|------|
| UnlimitAI Studio | github.com/CherryHQ/cherry-studio | Public (fork) | ✅ 已推送 |
| ai-smart-band | github.com/aleven18/ai-smart-band | Private | ⚠️ Git 本地就绪，push 网络超时 |
| home-ai-hub | github.com/aleven18/home-ai-hub | Private | ✅ 已推送 |
| smart-home-deploy | github.com/aleven18/smart-home-deploy | Private | ✅ 已推送 |

## 技术栈汇总

### 前端
| 技术 | 版本 | 用途 |
|------|------|------|
| Electron | 41 | 桌面壳 |
| React | 19 | UI 框架 |
| Three.js / R3F | — | 3D 渲染 (AI Office) |
| @cherrystudio/ui | — | Shadcn+Tailwind 组件库 |
| Recharts | 2.15 | 健康数据图表 |
| Zustand | 5 | 状态管理 |
| lucide-react | — | 图标库 |

### 后端
| 技术 | 版本 | 用途 |
|------|------|------|
| FastAPI | — | Health API (ai-smart-band/cloud) |
| Express | 4.18 | Home Hub API |
| PostgreSQL | 16 | 统一数据存储 |
| Redis | 7 | 缓存 + 消息队列 |
| Docker Compose | — | 服务编排 |

### AI/ML
| 技术 | 用途 |
|------|------|
| TFLite | 5 个健康预测模型 |
| VRM + @pixiv/three-vrm | 虚拟人渲染 |
| Web Speech API | STT/TTS |
| Ollama (可选) | 本地 LLM 推理 |

## API 接口清单

### Health API (FastAPI :8000)
- `GET /health` — 服务健康检查
- `GET /dashboard` — 健康数据总览
- `GET /heart-rate` — 心率数据
- `GET /sleep` — 睡眠数据
- `GET /activity` — 运动数据
- `GET /alerts` — AI 异常检测告警

### Home Hub API (Express :3001)
- 飞书消息 Webhook
- 设备控制 API
- VRM 角色服务

### Electron IPC
- `window.api.health.*` — 健康数据桥接
- `window.api.smarthome.*` — 智能家居控制
- `window.api.fs.*` — 文件系统访问（COG Vault）

## 共享依赖

| 依赖 | US | Band Desktop | Home Hub |
|------|-----|-------------|----------|
| React | 19 | 18 | — (Vue 3) |
| Zustand | ✅ | ✅ | — |
| lucide-react | ✅ | ✅ | — |
| Recharts | — | ✅ | — |
| Express | — | — | ✅ |
| FastAPI | — | ✅ (cloud) | — |

## 部署架构

```
用户 macOS
├── UnlimitAI Studio.app (Electron)
│   ├── Renderer (React SPA)
│   ├── Main Process (Node.js)
│   └── IPC Bridge
│
└── Docker Desktop
    ├── postgres:16-alpine (:5432)
    ├── redis:7-alpine (:6379)
    ├── health-api (:8000)
    └── home-hub-api (:3001)

外部服务（可选）
├── Home Assistant (局域网)
├── Ollama (本地 LLM)
└── 飞书开放平台
```
