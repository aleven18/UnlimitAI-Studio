# UnlimitAI Studio — 静态安全扫描报告

**扫描时间**: 2026-06-10
**扫描范围**: `src/` 下所有 `.ts` / `.tsx`（排除 `node_modules`、`__tests__`、`*.test.*`）
**文件数量**: ~3015 个文件
**扫描维度**: 12 个安全维度

---

## 摘要

| 级别 | 数量 |
|------|------|
| P0（立即修复） | 5 |
| P1（高优先级） | 10 |
| P2（中等优先级） | 6 |
| **合计** | **21** |

---

## P0 — 立即修复（远程代码执行/数据泄露）

### 1. [P0] [远程代码执行] `src/main/mcpServers/hub/worker.ts:81`

```typescript
const wrappedCode = "return (async () => {\\n" + code + "\\n})()"
const fn = new Function(...contextKeys, wrappedCode)
return await fn(...contextValues)
```

**问题**: 使用 `new Function()` 执行动态代码，等同于 `eval()`。虽然运行在 worker 线程中，但 code 参数如果来自不可信来源（如 MCP server），可能导致远程代码执行。

**建议**: 如功能必需，确保 `code` 仅来自可信源，添加严格的代码签名/校验机制，或在沙箱（如 VM2/isolated-vm）中执行。

---

### 2. [P0] [命令注入] `src/main/services/OpenClawService.ts:250`

```typescript
const newPath = currentPath ? `${currentPath};${binDir}` : binDir
execSync(`reg add "HKCU\\Environment" /v Path /t REG_EXPAND_SZ /d "${newPath}" /f`)
```

**问题**: `execSync` 使用模板字符串拼接 `newPath`，如果 `binDir` 包含恶意字符（如 `"` 或 `&`），攻击者可注入任意 Windows 注册表命令。类似问题出现在行 257、286、288。

**建议**: 使用 `reg add` 的标准参数方式或使用 `child_process.execFile`（不通过 shell 解析）。

---

### 3. [P0] [命令注入] `src/main/services/OpenClawService.ts:566`

```typescript
const output = execSync(`netstat -ano | findstr ":${this.gatewayPort}"`, { encoding: 'utf-8' })
```

```typescript
execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' })
```

**问题**: `gatewayPort` 或 `pid` 如果被篡改（如通过 IPC），可能导致命令注入。`execSync` 通过 shell 执行，管道符 `|` 进一步增加风险。

**建议**: 使用 `execFile` 或参数化调用，避免 shell 解释。

---

### 4. [P0] [不安全的 Electron 配置] `src/main/services/SearchService.ts:43-44`

```typescript
nodeIntegration: true,
contextIsolation: false,
```

**问题**: 搜索窗口禁用了上下文隔离并启用了 Node.js 集成。如果该窗口加载了任何远程内容或用户可控 HTML，攻击者可直接访问 Node.js API，实现完整系统控制。

**建议**: 改为 `nodeIntegration: false, contextIsolation: true`，通过 preload 脚本暴露所需 API。

---

### 5. [P0] [不安全的 Electron 配置] `src/main/mcpServers/browser/controller.ts:305`

```typescript
contextIsolation: false,
```

**问题**: 浏览器 MCP server 的 TabBar BrowserView 禁用了上下文隔离。如果标签栏加载了不可信内容，可能跨越到主进程上下文。

**建议**: 启用 `contextIsolation: true`，通过 preload 暴露必要的 IPC 通信接口。

---

## P1 — 高优先级（XSS/注入/路径遍历）

### 6. [P1] [XSS] `src/renderer/pages/home/Messages/Tools/MessageMcpTool.tsx:363`

```typescript
<MarkdownContainer className="markdown" dangerouslySetInnerHTML={{ __html: highlightedResponse }} />
```

**问题**: MCP 工具的响应通过 `highlightCode()` 生成 HTML 后直接注入，未经 `DOMPurify` 消毒。MCP server 返回的恶意响应可包含 `<script>` 标签或事件处理器。

**建议**: 在 `setHighlightedResponse` 之前使用 `DOMPurify.sanitize(result)` 过滤。

---

### 7. [P1] [XSS] `src/renderer/components/ErrorDetailModal/index.tsx:203`

```typescript
dangerouslySetInnerHTML={{ __html: highlightedString }}
```

**问题**: 错误详情通过 `highlightCode()` 生成 HTML 直接注入。当 `cause` 无法解析为 JSON 时（行 181），原始字符串未经消毒直接渲染。如果错误信息来自 LLM 响应，可能包含恶意 HTML。

**建议**: 对 `highlightedString` 使用 `DOMPurify.sanitize()`。

---

### 8. [P1] [XSS] `src/renderer/pages/translate/components/TranslateOutputPane.tsx:44`

```typescript
<div className="markdown" dangerouslySetInnerHTML={{ __html: renderedMarkdown }} />
```

**问题**: 翻译输出的 Markdown 渲染结果直接注入。如果 LLM 返回的翻译中包含恶意 HTML/JS，将被直接执行。

**建议**: 使用 `DOMPurify.sanitize(renderedMarkdown)` 过滤后再注入。

---

### 9. [P1] [XSS] `src/renderer/pages/home/Messages/Blocks/CitationBlock.tsx:67-79`

```typescript
dangerouslySetInnerHTML={{
  __html:
    (block.response?.results as GroundingMetadata)?.searchEntryPoint?.renderedContent
      ?.replace(/@media \(prefers-color-scheme: light\)/g, 'body.light')
      ...
}}
```

**问题**: Gemini 搜索入口的 `renderedContent` 直接注入 DOM。虽然这是 Gemini API 返回的 HTML，但未经验证直接渲染存在风险。

**建议**: 使用 `DOMPurify` 清理后渲染。

---

### 10. [P1] [XSS — innerHTML] `src/renderer/components/Preview/utils.ts:64`

```typescript
tempDiv.innerHTML = sanitizedContent
```

**问题**: 虽然变量名为 `sanitizedContent`，但在 SVG 解析失败的回退路径中直接赋值 `innerHTML`。需确认上游是否真正执行了消毒。

**建议**: 在此处也显式调用 `DOMPurify.sanitize()`。

---

### 11. [P1] [命令注入] `src/main/services/protocol/ProtocolService.ts:182-183`

```typescript
const { stdout, stderr } = await execAsync(
  `update-desktop-database ${escapePathForExec(application.getPath('feature.protocol.desktop_entries'))}`
)
```

**问题**: 虽然使用了 `escapePathForExec()`，但依赖 `execAsync`（通过 shell 执行）。如果 `escapePathForExec` 实现有缺陷，仍可能被注入。

**建议**: 使用 `execFile` 避免经过 shell。

---

### 12. [P1] [命令注入] `src/main/services/OvmsManager.ts:192`

```typescript
exec(`"${runBatPath}"`, { cwd: ovmsDir }, (error) => { ... })
```

**问题**: `exec` 通过 shell 执行 `runBatPath`，如果路径包含特殊字符，可能被利用。

**建议**: 使用 `execFile` 或 `spawn` 并传入数组参数。

---

### 13. [P1] [命令注入] `src/main/services/fileProcessing/processors/ovocr/utils.ts:57`

```typescript
await execAsync(`"${getOvOcrScriptPath()}"`, { cwd: workingDirectory, ... })
```

**问题**: 通过 `exec` 执行脚本路径，如果脚本路径可控或包含特殊字符，存在命令注入风险。

**建议**: 使用 `execFile`。

---

### 14. [P1] [IPC 安全 — 缺少输入验证] `src/main/ipc.ts:242`

```typescript
ipcMain.handle(IpcChannel.App_ResolvePath, async (_, filePath: string) => {
  return path.resolve(untildify(filePath))
})
```

**问题**: 直接将 renderer 传入的 `filePath` 进行 `path.resolve`，无任何范围限制。恶意 renderer 可探测任意文件系统路径。

**建议**: 添加白名单目录验证或至少限制返回的路径范围。

---

### 15. [P1] [IPC 安全 — shell:true] `src/main/utils/process.ts:434`

```typescript
return spawn(quotedCommand, args, { ...baseOptions, shell: true })
```

**问题**: Windows 上非 `.exe` 命令强制使用 `shell: true`。虽然对命令做了引号包裹，但如果 `args` 包含恶意内容，仍可能通过 shell 特殊字符注入。

**建议**: 确保 `args` 数组中每个元素经过严格转义，或尽量避免 `shell: true`。

---

## P2 — 中等优先级（信息泄露/不良实践）

### 16. [P2] [不安全的 Electron 配置] `src/main/core/window/windowRegistry.ts:85,87`

```typescript
webSecurity: false,
...
allowRunningInsecureContent: true,
```

**问题**: 主窗口和多个子窗口禁用了 `webSecurity`（同源策略）并允许加载不安全内容。虽然桌面应用常因加载本地资源需要此设置，但也允许加载任意远程内容而不受同源策略约束。类似配置出现在行 125、181、239。

**建议**: 如果必须禁用，确保通过 CSP 头进一步限制可加载的资源来源。

---

### 17. [P2] [敏感数据泄露] `src/renderer/pages/ai-office/AIOfficePage.tsx:316-320`

```typescript
console.log('[AIOffice] Canvas onCreated fired — scene should be visible')
...
console.log('[AIOffice] sceneReady = true')
```

**问题**: 生产代码中残留大量 `console.log/error/warn`（AIOffice 模块超过 15 处）。虽然这些特定日志不含敏感数据，但违反了项目规范（"Never use console.log — always use loggerService"），且可能在未来引入敏感信息泄露。

其他 `console` 使用位置:
- `src/renderer/components/AIOffice/NutritionPanel.tsx` — 3 处
- `src/renderer/components/AIOffice/SmartHomePanel.tsx` — 2 处
- `src/renderer/components/AIOffice/VoiceControl.tsx` — 1 处
- `src/renderer/windows/migrationV2/hooks/useMigrationProgress.ts` — 2 处

**建议**: 全部替换为 `loggerService.withContext()` 调用。

---

### 18. [P2] [不安全的 URL fetch — SSRF] `src/main/services/SmartHomeBridgeService.ts:16`

```typescript
const url = `${HOME_API_BASE}${endpoint}`
const response = await fetch(url, { signal: AbortSignal.timeout(5000), ...options })
```

**问题**: `endpoint` 直接拼接到 URL 中。虽然 `HOME_API_BASE` 是硬编码的 `localhost:3001`，但 `endpoint` 如果来自 IPC 输入，可通过 `../` 进行路径遍历。

**建议**: 对 `endpoint` 进行白名单校验或 URL 规范化。

---

### 19. [P2] [eval 通过模板字符串注入] `src/main/utils/windowUtil.ts:32`

```typescript
void browserWindow.webContents.devToolsWebContents?.executeJavaScript(`
    const overriddenStyle = document.createElement('style');
    overriddenStyle.innerHTML = '${css.replaceAll('\\n', ' ')}';
    ...
`)
```

**问题**: `css` 变量通过模板字符串注入到 `executeJavaScript` 中。如果 `css` 包含 `'` 字符，可逃逸字符串并注入任意 JS。虽然目标仅是 DevTools 窗口，风险较低。

**建议**: 对 `css` 中的单引号进行转义，或使用 IPC 通信代替 `executeJavaScript`。

---

### 20. [P2] [未验证的正则表达式] `src/main/mcpServers/filesystem/tools/grep.ts:87`

```typescript
regex = new RegExp(data.pattern, 'gi')
```

**问题**: MCP filesystem grep 工具直接使用用户输入构建正则表达式，可能导致 ReDoS（正则表达式拒绝服务）。类似问题在 `src/main/mcpServers/filesystem/types.ts:314`。

**建议**: 添加正则表达式复杂度限制或使用超时保护。

---

### 21. [P2] [JSON.parse 未验证数据] 多处

典型位置:
- `src/main/services/OvmsManager.ts:89` — `JSON.parse(childStdout)`
- `src/main/services/KnowledgeService.ts:200` — `JSON.parse(fs.readFileSync(...))`
- `src/main/services/mcp/McpService.ts:966` — `JSON.parse(args)`

**问题**: 多处 `JSON.parse` 未使用 Zod/Schema 验证解析结果。如果输入数据被篡改，可能导致类型混淆或意外行为。

**建议**: 使用 `zod` schema 的 `.safeParse()` 或 `.parse()` 验证解析后的数据结构。

---

## 已确认的安全亮点

以下安全实践值得肯定:

1. **URL 安全**: `isSafeExternalUrl()` 工具函数对所有外部 URL 进行白名单协议检查（仅允许 http/https/mailto 和受控的编辑器 deep-link）
2. **路径安全**: 项目使用 `isPathInside()` 进行路径遍历保护，`sanitizeFilename()` 和 `sanitizeKnowledgeUrl()` 进行路径/URL 消毒
3. **XSS 防护**: `McpDescription.tsx` 正确使用了 `DOMPurify.sanitize()`；`SearchResults.tsx` 在注入前对 HTML 实体进行了转义
4. **无硬编码密钥**: 未发现 API key、secret、password 等硬编码值
5. **无 SQL 注入**: 数据库访问使用 Drizzle ORM（参数化查询），未发现字符串拼接 SQL
6. **MCP 代码执行沙箱化**: MCP hub worker 在独立线程中运行

---

## 修复优先级建议

| 优先级 | 行动 |
|--------|------|
| **立即** | 修复 #4, #5（Electron 安全配置）；修复 #1（new Function） |
| **本周** | 修复 #2, #3（命令注入）；修复 #6, #7, #8（XSS） |
| **本月** | 修复 #9-#15（剩余 XSS/注入/IPC 问题） |
| **持续** | 修复 #16-#21（配置/实践改进） |
