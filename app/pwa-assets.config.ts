import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generates the home-screen icons from public/icon.svg: npm run icons
// The SVG already has its own navy background and margins, so the iPhone and
// regular icons use it as is. The maskable icon (Android) gets extra margin,
// so the owl stays inside the circle Android may crop to.
const background = '#2f4a6d'
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background } },
    maskable: { ...minimal2023Preset.maskable, padding: 0.2, resizeOptions: { background } },
  },
  images: ['public/icon.svg'],
})
