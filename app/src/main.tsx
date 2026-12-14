import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts offered in the settings, bundled so they also work offline.
import '@fontsource/heebo/hebrew-400.css'
import '@fontsource/heebo/hebrew-700.css'
import '@fontsource/heebo/latin-400.css'
import '@fontsource/heebo/latin-700.css'
import '@fontsource/frank-ruhl-libre/hebrew-400.css'
import '@fontsource/frank-ruhl-libre/hebrew-700.css'
import '@fontsource/frank-ruhl-libre/latin-400.css'
import '@fontsource/frank-ruhl-libre/latin-700.css'
import './index.css'
import App from './App.tsx'
import { startAutoSync } from './sync'

startAutoSync()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
