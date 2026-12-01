import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generates the home-screen icons from public/icon.svg: npm run icons
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#2f5d50' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#2f5d50' } },
  },
  images: ['public/icon.svg'],
})
