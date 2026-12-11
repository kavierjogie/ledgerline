import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Ledgerline — personal finance',
        short_name: 'Ledgerline',
        description: 'Private, offline personal finance tracker. Your data stays on this device.',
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
})
