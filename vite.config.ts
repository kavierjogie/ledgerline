import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import pkg from './package.json' with { type: 'json' }
import { research } from './api/research.ts'

/**
 * Serves the /api/research Vercel function in `vite dev` and `vite preview` too, with keys from
 * .env.local (ADZUNA_APP_ID, ADZUNA_APP_KEY). Server-side only: these are not VITE_ variables.
 */
function researchApi(env: Record<string, string>): Plugin {
  // Must return nothing: Vite would call a returned function as a post-middleware hook.
  const handle = (server: { middlewares: { use: (path: string, fn: (req: { url?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b: string) => void }) => void) => unknown } }): void => {
    server.middlewares.use('/api/research', async (req, res) => {
      const r = await research(new URL(`/api/research${req.url ?? ''}`, 'http://localhost'), env)
      res.statusCode = r.status
      r.headers.forEach((v, k) => res.setHeader(k, v))
      res.end(await r.text())
    })
  }
  return { name: 'research-api', configureServer: handle, configurePreviewServer: handle }
}

export default defineConfig(({ mode }) => ({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    researchApi(loadEnv(mode, process.cwd(), 'ADZUNA_')),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Ledgerline — personal finance',
        short_name: 'Ledgerline',
        description: 'Private cash-flow planner that helps you find realistic, researched ways to earn a second income. Your financial data stays on this device.',
        theme_color: '#1F5C45',
        background_color: '#F1EFEA',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        // Routing is hash-based, so only the root is an app page. Other navigations (e.g. /sw.js typed
        // into the address bar) go to the network instead of being answered with the app shell.
        navigateFallbackAllowlist: [/^\/(index\.html)?(\?.*)?$/],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 600 },
  test: { environment: 'node', setupFiles: ['./src/test/setup.ts'] },
}))
