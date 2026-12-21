import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts offered in the settings, bundled so they also work offline. Rubik is the default:
// 400 for text, 500 for lightly stressed text, 600-700 for titles and labels.
import '@fontsource/rubik/hebrew-400.css'
import '@fontsource/rubik/hebrew-500.css'
import '@fontsource/rubik/hebrew-600.css'
import '@fontsource/rubik/hebrew-700.css'
import '@fontsource/rubik/latin-400.css'
import '@fontsource/rubik/latin-500.css'
import '@fontsource/rubik/latin-600.css'
import '@fontsource/rubik/latin-700.css'
import '@fontsource/heebo/hebrew-400.css'
import '@fontsource/heebo/hebrew-700.css'
import '@fontsource/heebo/latin-400.css'
import '@fontsource/heebo/latin-700.css'
import '@fontsource/frank-ruhl-libre/hebrew-400.css'
import '@fontsource/frank-ruhl-libre/hebrew-700.css'
import '@fontsource/frank-ruhl-libre/latin-400.css'
import '@fontsource/frank-ruhl-libre/latin-700.css'
import './index.css'
import { recoverAtStart } from './recovery.ts'

// A restore cut off last time is finished first (package ג3), before the modules that read and write the
// progress load: App imports progress.ts, which reads the progress as it loads. A regular start, with no
// unfinished restore, goes straight on without touching any storage here.
async function start() {
  await recoverAtStart()
  const [{ default: App }, { startAutoSync }] = await Promise.all([import('./App.tsx'), import('./sync')])
  startAutoSync()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
void start()
