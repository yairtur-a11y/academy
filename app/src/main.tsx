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
  // Asks the browser not to clear the progress when the device runs low on space. It may refuse; nothing depends on it.
  void navigator.storage?.persist?.().catch(() => false)
  // Package ג4: the memory sync, off by default. A remote exists only in development, as a mock.
  void import('./evidence-sync.ts').then(async (m) => {
    if (import.meta.env.DEV) {
      const mock = await import('./evidence-mock.ts')
      m.setEvidenceRemote(mock.mockRemote())
      Object.assign(window, { academyEvidenceMock: mock.mockControls, academyEvidenceSync: m.syncEvidenceNow })
    }
    m.startEvidenceSync()
  })
  // Package ח: the weekly review through the private log repository. Without a send key nothing is sent or read.
  // In development only, a mock repository in this browser's storage stands in for it.
  void import('./review-channel.ts').then(async (m) => {
    if (import.meta.env.DEV) {
      const mock = await import('./review-mock.ts')
      m.setReviewFetch(mock.mockFetch)
      Object.assign(window, { academyReviewMock: mock.reviewMockControls, academyReviewCheck: m.checkForReview, academyReviewSend: m.sendForReview })
    }
    m.startReviewChannel()
  })
  // Package ה: in development only, the weekly digest of this browser's memory (synthetic data in tests),
  // so the review can be tried end to end. Nothing like it exists in the public build: no data leaves here.
  if (import.meta.env.DEV)
    void Promise.all([import('./review-digest.ts'), import('./memory.ts')]).then(([d, m]) =>
      Object.assign(window, {
        academyReview: {
          digest: async (to?: number) =>
            d.buildDigest(await m.memoryStore().all(), { to: to ?? d.reviewWeekEnding(new Date().toISOString()), partial: false }),
        },
      }),
    )
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
void start()
