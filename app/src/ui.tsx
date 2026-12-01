import { setTextSize, useProgress } from './progress'

export const go = (path: string) => {
  location.hash = '#/' + path
}

export function TextSizeButton() {
  const p = useProgress()
  const labels = ['קטן', 'רגיל', 'גדול']
  return (
    <button
      className="icon-btn"
      onClick={() => setTextSize(((p.textSize + 1) % 3) as 0 | 1 | 2)}
      aria-label={`גודל טקסט: ${labels[p.textSize]}. לחץ לשינוי`}
      title="גודל טקסט"
    >
      <span aria-hidden="true" className="aa">
        א<small>א</small>
      </span>
    </button>
  )
}
