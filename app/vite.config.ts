import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Relative base so the build works from any static host path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // Ask before switching to a new version, so a lesson in progress is never reloaded under you.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'לוגיקה ובניית טיעון',
        short_name: 'לוגיקה',
        description: 'קורס מבוא בלוגיקה ובניית טיעון',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#2f5d50',
        background_color: '#f7f4ee',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // woff2: the bundled Hebrew fonts (only the Hebrew and Latin subsets are imported)
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  // The bundle is mostly lesson text (~185 kB gzipped); fine for a personal app.
  build: { chunkSizeWarningLimit: 1000 },
})
