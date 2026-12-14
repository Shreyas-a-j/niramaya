import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const key = env.VITE_SUPABASE_ANON_KEY ?? ''
  let role
  try { role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role } catch { /* Publishable keys are not JWTs. */ }
  if (key.startsWith('sb_secret_') || role === 'service_role') throw new Error('Use a public Supabase publishable/anon key; secret keys cannot enter a browser build.')
  return {
  build: { rollupOptions: { output: { manualChunks: env.VITE_SUPABASE_URL && key ? id => id.includes('/node_modules/@supabase/') ? 'supabase' : undefined : undefined } } },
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
