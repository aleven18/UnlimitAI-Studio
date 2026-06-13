export const hubWorkerSource = `
const crypto = require('node:crypto')
const { parentPort } = require('node:worker_threads')

const MAX_LOGS = 1000

const logs = []
const pendingCalls = new Map()
let isExecuting = false

const stringify = (value) => {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value instanceof Error) return value.message

  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

const pushLog = (level, args) => {
  if (logs.length >= MAX_LOGS) {
    return
  }

  const message = args.map((arg) => stringify(arg)).join(' ')
  const entry = \`[\${level}] \${message}\`
  logs.push(entry)
  parentPort?.postMessage({ type: 'log', entry })
}

const capturedConsole = {
  log: (...args) => pushLog('log', args),
  warn: (...args) => pushLog('warn', args),
  error: (...args) => pushLog('error', args),
  info: (...args) => pushLog('info', args),
  debug: (...args) => pushLog('debug', args)
}

const callTool = (name, params) =>
  new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID()
    pendingCalls.set(requestId, { resolve, reject })
    parentPort?.postMessage({ type: 'callTool', requestId, name, params })
  })

const mcp = {
  callTool,
  log: (level, message, fields) => {
    const safeLevel = typeof level === 'string' ? level : 'info'
    const safeMsg = typeof message === 'string' ? message : stringify(message)
    if (fields !== undefined) {
      pushLog(safeLevel, [safeMsg, fields])
    } else {
      pushLog(safeLevel, [safeMsg])
    }
  }
}

const buildContext = () => {
  return {
    mcp,
    parallel: (...promises) => Promise.all(promises),
    settle: (...promises) => Promise.allSettled(promises),
    console: capturedConsole
  }
}

// Security: blocklist of globals that must not be accessed via dynamic code
const BLOCKED_GLOBALS = ['require', 'process', 'global', 'globalThis', 'Function', 'eval', 'Proxy', 'Reflect', 'WeakRef', 'FinalizationRegistry']
const MAX_CODE_LENGTH = 100000

const runCode = async (code, context) => {
  if (typeof code !== 'string' || code.trim().length === 0) {
    throw new Error('Invalid code: code must be a non-empty string')
  }

  if (code.length > MAX_CODE_LENGTH) {
    throw new Error('Code exceeds maximum allowed length (' + code.length + ' > ' + MAX_CODE_LENGTH + ')')
  }

  // Block obvious attempts to access dangerous globals
  for (const blocked of BLOCKED_GLOBALS) {
    const pattern = new RegExp('\\\\b' + blocked + '\\\\b', 'g')
    const matches = code.match(pattern)
    if (matches && matches.length > 0) {
      if (!Object.keys(context).includes(blocked)) {
        throw new Error('Access to "' + blocked + '" is not allowed in sandboxed code')
      }
    }
  }

  const contextKeys = Object.keys(context)
  const contextValues = contextKeys.map((key) => context[key])

  // We run in an async context to allow top-level await inside the provided code.
  // IMPORTANT: Users should explicitly return the final value.
  const wrappedCode = "return (async () => {\\n" + code + "\\n})()"

  const fn = new Function(...contextKeys, wrappedCode)

  // Enforce execution timeout (30s) to prevent infinite loops
  const TIMEOUT_MS = 30000
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Code execution timed out after ' + TIMEOUT_MS + 'ms')), TIMEOUT_MS)
  })

  return await Promise.race([fn(...contextValues), timeoutPromise])
}

const handleExec = async (code) => {
  if (isExecuting) {
    return
  }

  if (typeof code !== 'string' || code.trim().length === 0) {
    parentPort?.postMessage({ type: 'error', error: 'Invalid code: code must be a non-empty string' })
    return
  }

  parentPort?.postMessage({ type: 'log', level: 'info', message: 'Executing dynamic code (sandboxed worker)' })
  isExecuting = true

  try {
    const context = buildContext()
    const result = await runCode(code, context)
    parentPort?.postMessage({ type: 'result', result, logs: logs.length > 0 ? logs : undefined })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    parentPort?.postMessage({ type: 'error', error: errorMessage, logs: logs.length > 0 ? logs : undefined })
  } finally {
    pendingCalls.clear()
  }
}

const handleToolResult = (message) => {
  const pending = pendingCalls.get(message.requestId)
  if (!pending) {
    return
  }
  pendingCalls.delete(message.requestId)
  pending.resolve(message.result)
}

const handleToolError = (message) => {
  const pending = pendingCalls.get(message.requestId)
  if (!pending) {
    return
  }
  pendingCalls.delete(message.requestId)
  pending.reject(new Error(message.error))
}

parentPort?.on('message', (message) => {
  if (!message || typeof message !== 'object') {
    return
  }
  switch (message.type) {
    case 'exec':
      handleExec(message.code)
      break
    case 'toolResult':
      handleToolResult(message)
      break
    case 'toolError':
      handleToolError(message)
      break
    default:
      break
  }
})
`
