import react from '@vitejs/plugin-react-swc'
import { resolve } from 'path'
import { defineConfig } from 'vite'

export default defineConfig({
  root: resolve('src/renderer'),
  plugins: [react({ tsDecorators: true }), (async () => (await import('@tailwindcss/vite')).default())()],
  resolve: {
    alias: {
      '@renderer': resolve('src/renderer'),
      '@shared': resolve('src/shared'),
      '@types': resolve('src/renderer/types'),
      '@logger': resolve('src/renderer/services/LoggerService'),
      '@data': resolve('src/renderer/data'),
      '@cherrystudio/ui/icons': resolve('packages/ui/src/components/icons'),
      '@cherrystudio/ui': resolve('packages/ui/src')
    }
  },
  server: {
    port: 5173,
    open: false
  },
  optimizeDeps: {
    esbuildOptions: {
      target: 'esnext'
    }
  },
  build: {
    target: 'esnext'
  }
})
