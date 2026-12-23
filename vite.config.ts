import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { writeFileSync } from 'fs'
import { DEFAULT_BASE_PATH, normalizeBasePath } from './src/config/base-path'
import buildOutDir from './build-out-dir.json'

const BUILD_OUT_DIR = buildOutDir.outDir

/** 构建时按 base 路径生成 Netlify/Cloudflare Pages SPA 回退规则 */
function spaRedirectsPlugin(basePath: string, outDir: string) {
  return {
    name: 'spa-redirects',
    closeBundle() {
      const rule =
        basePath === '/'
          ? '/*    /index.html   200'
          : `${basePath}*    ${basePath}index.html   200`
      writeFileSync(path.resolve(__dirname, outDir, '_redirects'), `${rule}\n`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isTauriEnv = !!(process.env.TAURI_ENV_PLATFORM || process.env.TAURI_PLATFORM)
  // Tauri 从协议根路径加载资源，使用 '/' 避免嵌套路由下相对路径失效
  const base = isTauriEnv ? '/' : normalizeBasePath(env.VITE_BASE_PATH || DEFAULT_BASE_PATH)

  return {
    base,
    build: {
      outDir: BUILD_OUT_DIR,
    },
    plugins: [react(), tailwindcss(), spaRedirectsPlugin(base, BUILD_OUT_DIR)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    //  开发端口号
    server: {
      port: 5173,
      strictPort: true,
      // tauri dev 时 Cargo 会锁定 src-tauri/target 下的 .dll，Vite 监听会触发 EBUSY
      watch: {
        ignored: ['**/src-tauri/**'],
      },
    },
    preview: {
      port: 4173,
    },
    test: {
      environment: 'happy-dom',
      include: ['src/**/*.test.ts'],
    },
  }
})
