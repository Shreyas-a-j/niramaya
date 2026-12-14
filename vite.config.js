import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const key = env.VITE_SUPABASE_ANON_KEY ?? ''
  let role
  try { role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role } catch { /* Publishable keys are not JWTs. */ }
  if (key.startsWith('sb_secret_') || role === 'service_role') throw new Error('Use a public Supabase publishable/anon key; secret keys cannot enter a browser build.')
  const manualChunks = id => {
    if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
    if (/\/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return 'motion'
    if (env.VITE_SUPABASE_URL && key && id.includes('/node_modules/@supabase/')) return 'supabase'
  }
  return {
  build: { rollupOptions: { output: { manualChunks, onlyExplicitManualChunks: true } } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Niramaya',
        short_name: 'Niramaya',
        start_url: '/asha',
        display: 'standalone',
        theme_color: '#080d16',
        background_color: '#080d16',
        icons: [192, 512].map(size => ({
          src: `/icons/icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: 'image/png'
        }))
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,png,webmanifest}']
      }
    })
  ]
  }
})
