import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react-swc'
import { CodeInspectorPlugin } from 'code-inspector-plugin'
import { defineConfig } from 'electron-vite'
import { resolve } from 'path'
import { visualizer } from 'rollup-plugin-visualizer'

// assert not supported by biome
// import pkg from './package.json' assert { type: 'json' }
import pkg from './package.json'
import { buildProxyBootstrapPlugin } from './scripts/buildProxyBootstrapPlugin'

const visualizerPlugin = (type: 'renderer' | 'main') => {
  return process.env[`VISUALIZER_${type.toUpperCase()}`] ? [visualizer({ open: true })] : []
}

const isDev = process.env.NODE_ENV === 'development'
const isProd = process.env.NODE_ENV === 'production'
const bundledMainDependencies = new Set(['@vectorstores/libsql'])
const mainExternalDependencies = Object.keys(pkg.dependencies).filter(
  (dependency) => !bundledMainDependencies.has(dependency)
)

export default defineConfig({
  main: {
    plugins: [
      ...visualizerPlugin('main'),
      buildProxyBootstrapPlugin({
        dependencies: Object.keys(pkg.dependencies),
        isProd,
        rootDir: __dirname
      })
    ],
    resolve: {
      alias: {
        '@main': resolve('src/main'),
        '@application': resolve('src/main/core/application'),
        '@types': resolve('src/renderer/types'),
        '@data': resolve('src/main/data'),
        '@shared': resolve('src/shared'),
        '@logger': resolve('src/main/core/logger/LoggerService'),
        '@mcp-trace/trace-core': resolve('packages/mcp-trace/trace-core'),
        '@mcp-trace/trace-node': resolve('packages/mcp-trace/trace-node'),
        '@vectorstores/libsql': resolve('packages/vectorstores/libsql/src/index.ts'),
        '@cherrystudio/provider-registry/node': resolve('packages/provider-registry/src/registry-loader'),
        '@cherrystudio/provider-registry': resolve('packages/provider-registry/src'),
        '@test-mocks': resolve('tests/__mocks__'),
        '@test-helpers': resolve('tests/helpers')
      }
    },
    build: {
      rollupOptions: {
        external: ['bufferutil', 'utf-8-validate', 'electron', ...mainExternalDependencies],
        output: {
          manualChunks: undefined, // 彻底禁用代码分割 - 返回 null 强制单文件打包
          inlineDynamicImports: true // 内联所有动态导入，这是关键配置
        },
        onwarn(warning, warn) {
          if (warning.code === 'COMMONJS_VARIABLE_IN_ESM') return
          warn(warning)
        }
      },
      sourcemap: isDev
    },
    esbuild: isProd ? { legalComments: 'none' } : {},
    optimizeDeps: {
      noDiscovery: isDev
    }
  },
  preload: {
    plugins: [
      react({
        tsDecorators: true
      })
    ],
    resolve: {
      alias: {
        '@shared': resolve('src/shared'),
        '@mcp-trace/trace-core': resolve('packages/mcp-trace/trace-core')
      }
    },
    build: {
      sourcemap: isDev,
      rollupOptions: {
        // Unlike renderer which auto-discovers entries from HTML files,
        // preload requires explicit entry point configuration for multiple scripts
        input: {
          index: resolve(__dirname, 'src/preload/index.ts'),
          simplest: resolve(__dirname, 'src/preload/simplest.ts') // Minimal preload
        },
        external: ['electron'],
        output: {
          entryFileNames: '[name].js',
          format: 'cjs'
        }
      }
    }
  },
  renderer: {
    plugins: [
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true,
        routesDirectory: resolve('src/renderer/routes'),
        generatedRouteTree: resolve('src/renderer/routeTree.gen.ts')
      }),
      (async () => (await import('@tailwindcss/vite')).default())(),
      react({
        tsDecorators: true
      }),
      ...(isDev ? [CodeInspectorPlugin({ bundler: 'vite' })] : []), // 只在开发环境下启用 CodeInspectorPlugin
      ...visualizerPlugin('renderer')
    ],
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer'),
        '@shared': resolve('src/shared'),
        '@types': resolve('src/renderer/types'),
        '@logger': resolve('src/renderer/services/LoggerService'),
        '@data': resolve('src/renderer/data'),
        '@mcp-trace/trace-core': resolve('packages/mcp-trace/trace-core'),
        '@mcp-trace/trace-web': resolve('packages/mcp-trace/trace-web'),
        '@cherrystudio/ai-core/provider': resolve('packages/aiCore/src/core/providers'),
        '@cherrystudio/ai-core/built-in/plugins': resolve('packages/aiCore/src/core/plugins/built-in'),
        '@cherrystudio/ai-core': resolve('packages/aiCore/src'),
        '@cherrystudio/extension-table-plus': resolve('packages/extension-table-plus/src'),
        '@cherrystudio/ai-sdk-provider': resolve('packages/ai-sdk-provider/src'),
        '@cherrystudio/provider-registry/node': resolve('packages/provider-registry/src/registry-loader'),
        '@cherrystudio/provider-registry': resolve('packages/provider-registry/src'),
        '@cherrystudio/ui/icons': resolve('packages/ui/src/components/icons'),
        '@cherrystudio/ui': resolve('packages/ui/src'),
        '@test-mocks': resolve('tests/__mocks__')
      }
    },
    optimizeDeps: {
      exclude: ['pyodide'],
      esbuildOptions: {
        target: 'esnext' // for dev
      }
    },
    worker: {
      format: 'es'
    },
    build: {
      target: 'esnext', // for build
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/renderer/windows/main/index.html'),
          settings: resolve(__dirname, 'src/renderer/windows/settings/index.html'),
          quickAssistant: resolve(__dirname, 'src/renderer/windows/quickAssistant/index.html'),
          selectionToolbar: resolve(__dirname, 'src/renderer/windows/selection/toolbar/index.html'),
          selectionAction: resolve(__dirname, 'src/renderer/windows/selection/action/index.html'),
          traceWindow: resolve(__dirname, 'src/renderer/windows/trace/index.html'),
          migrationV2: resolve(__dirname, 'src/renderer/windows/migrationV2/index.html'),
          subWindow: resolve(__dirname, 'src/renderer/windows/subWindow/index.html')
        },
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return

            // Core React runtime stays with app code (small)
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return

            // ─── Large standalone chunks (kept as-is) ───
            // Three.js / VRM / 3D — only needed by AI Office
            if (
              id.includes('/three/') ||
              id.includes('/three-vrm/') ||
              id.includes('/postprocessing/') ||
              id.includes('/@react-three/')
            ) {
              return 'vendor-three'
            }
            // Mermaid / KaTeX — diagram rendering, on-demand
            if (id.includes('/mermaid/') || id.includes('/katex/')) {
              return 'vendor-diagrams'
            }

            // ─── Domain-based grouping for smaller packages ───

            // UI: Radix, Framer Motion, Styled-components, icons, Tailwind helpers
            if (
              id.includes('/@radix-ui/') ||
              id.includes('/radix-ui/') ||
              id.includes('/framer-motion/') ||
              id.includes('/motion/') ||
              id.includes('/styled-components/') ||
              id.includes('/@iconify/') ||
              id.includes('/lucide-react/') ||
              id.includes('/tailwind-merge/') ||
              id.includes('/clsx/') ||
              id.includes('/@emotion/') ||
              id.includes('/@floating-ui/') ||
              id.includes('/rc-input/') ||
              id.includes('/rc-select/') ||
              id.includes('/rc-virtual-list/') ||
              id.includes('/@ant-design/icons/') ||
              id.includes('/@dnd-kit/') ||
              id.includes('/@hello-pangea/')
            ) {
              return 'vendor-ui'
            }

            // State management: Redux, React-Query, SWR, Dexie
            if (
              id.includes('/redux/') ||
              id.includes('/react-query/') ||
              id.includes('/redux-persist/') ||
              id.includes('/@reduxjs/') ||
              id.includes('/swr/') ||
              id.includes('/dexie/')
            ) {
              return 'vendor-state'
            }

            // i18n
            if (id.includes('/i18next/') || id.includes('/react-i18next/')) {
              return 'vendor-i18n'
            }

            // Code: Shiki, CodeMirror, VSCode textmate
            if (
              id.includes('/shiki/') ||
              id.includes('/codemirror/') ||
              id.includes('/@codemirror/') ||
              id.includes('/@lezer/') ||
              id.includes('/vscode-oniguruma/') ||
              id.includes('/vscode-textmate/') ||
              id.includes('/@uiw/codemirror') ||
              id.includes('/codemirror-lang-mermaid/')
            ) {
              return 'vendor-code'
            }

            // Markdown/Unified: remark, rehype, unified, unist, hast, mdast
            if (
              id.includes('/remark-') ||
              id.includes('/rehype-') ||
              id.includes('/unified/') ||
              id.includes('/unist-') ||
              id.includes('/hast') ||
              id.includes('/mdast') ||
              id.includes('/react-markdown/') ||
              id.includes('/@shikijs/markdown-it/')
            ) {
              return 'vendor-markdown'
            }

            // AI: ai-sdk, langchain, provider packages
            if (
              id.includes('/ai-sdk/') ||
              id.includes('/@ai-sdk/') ||
              id.includes('/@langchain/') ||
              id.includes('/langchain/') ||
              id.includes('/ollama-ai-provider') ||
              id.includes('/@agentic/') ||
              id.includes('/@openrouter/')
            ) {
              return 'vendor-ai'
            }

            // Utils: lodash, dayjs, uuid, nanoid, zod, lodash-es
            if (
              id.includes('/lodash/') ||
              id.includes('/lodash-es/') ||
              id.includes('/dayjs/') ||
              id.includes('/uuid/') ||
              id.includes('/nanoid/') ||
              id.includes('/zod/') ||
              id.includes('/p-queue/') ||
              id.includes('/async-mutex/') ||
              id.includes('/lru-cache/') ||
              id.includes('/semver/') ||
              id.includes('/yaml/')
            ) {
              return 'vendor-utils'
            }

            // Rich text / Tiptap / Prosemirror / Yjs
            if (
              id.includes('/@tiptap/') ||
              id.includes('/prosemirror/') ||
              id.includes('/yjs/') ||
              id.includes('/y-protocols/')
            ) {
              return 'vendor-tiptap'
            }

            // TipTap math (KaTeX already in vendor-diagrams via separate check above)
            if (id.includes('/katex/') || id.includes('/@tiptap/extension-mathematics/')) {
              return 'vendor-diagrams'
            }

            // Network: axios, ky, undici, openapi
            if (
              id.includes('/axios/') ||
              id.includes('/ky/') ||
              id.includes('/undici/') ||
              id.includes('/form-data/')
            ) {
              return 'vendor-network'
            }

            // Tanstack: router, query, virtual
            if (id.includes('/@tanstack/')) {
              return 'vendor-tanstack'
            }

            // Allow individual shiki language files to code-split naturally
            if (id.includes('/@shikijs/langs/') && !id.endsWith('index.mjs')) return

            // ─── Fallback: everything else into vendor-misc ───
            return 'vendor-misc'
          }
        },
        onwarn(warning, warn) {
          if (warning.code === 'COMMONJS_VARIABLE_IN_ESM') return
          warn(warning)
        }
      }
    },
    esbuild: isProd ? { legalComments: 'none' } : {}
  }
})
