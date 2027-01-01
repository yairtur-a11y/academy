import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The version number is the count of commits: it goes up by itself with every change. A shallow clone would
// count 1, so the publishing workflow fetches the whole history, and a build without it stops here.
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
if (git('rev-parse', '--is-shallow-repository') === 'true') throw new Error('The version number needs the full Git history (fetch-depth: 0).')
const version = { number: Number(git('rev-list', '--count', 'HEAD')), builtAt: new Date().toISOString() }

// Keep disposable Windows builds outside OneDrive. CI publishes app/dist.
const localOutput = process.platform === 'win32' && !process.env.CI
  ? join(homedir(), 'AppData', 'Local', 'AcademyBuild', 'dist')
  : undefined

// Relative base so the build works from any static host path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    {
      // The published number, beside the app and outside its offline cache, so an old copy can see it is old.
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) })
      },
    },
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
        // woff2: the bundled Hebrew fonts (only the Hebrew and Latin subsets are imported). jpg: the map of the Tanakh.
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff2}'],
        navigateFallback: 'index.html',
        // Each course is one chunk, and it must be cached to work offline. With the Socratic
        // sequences and interlude plans of packages יא-יג a course passed the 2 MiB default.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  // The bundle is mostly lesson text (~185 kB gzipped); fine for a personal app.
  build: {
    chunkSizeWarningLimit: 1000,
    ...(localOutput ? { outDir: localOutput, emptyOutDir: true } : {}),
  },
})
