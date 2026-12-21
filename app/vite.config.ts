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
        name: 'האקדמיה של יאיר',
        short_name: 'האקדמיה',
        description: 'קורסים אישיים, שיעור קצר בכל פעם',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#486d8d',
        background_color: '#f5f8fa',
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
        // Each course is one chunk, and it must be cached to work offline. With the Socratic
        // sequences and interlude plans of packages יא-יג a course passed the 2 MiB default.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  // The bundle is mostly lesson text (~185 kB gzipped); fine for a personal app.
  build: { chunkSizeWarningLimit: 1000 },
})
