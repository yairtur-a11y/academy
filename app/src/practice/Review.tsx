import { useMemo, useRef, useState, type ReactNode } from 'react'
import { findQuestion, findSection, getTerm, courseQuestions, type Question } from '../content'
import { dueQuestionIds, isRetired, nextReviewDate, reviewAnswer, useProgress } from '../storage/progress'
import { Blocks, Inline, OptionWhy, Principle, ltr } from '../ui/Text'
import { dueTotal } from '../screens/Academy'
import { Owl, owlLine } from '../ui/Owl'
import { ReviewSpelling, ReviewTable, spellingItem } from '../lesson/TruthTable'
import { lastAnswered, logChoice, type LogKind } from '../storage/log'
import { useAttempt } from '../memory/memory'
import { features } from '../storage/features'
import {
  assignShows,
  byLeastSeen,
  byLevel,
  isReviewOnly,
  moreLabel,
  reviewContext,
  reviewVersions,
  type Located,
  type ReviewState,
} from './review-select'
import { BackBar, goApp, useAnswering } from '../ui/ui'

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })
}

// ---------- spaced review ----------

/** Fallback when the setting is missing (older saved progress). */
const SESSION_SIZE = 10

/** One review item: a question (possibly shown as a parallel version), a saved concept, or a saved section. */
type ReviewItem = { key: string; kind: 'q'; show: string } | { key: string; kind: 'term'; term: string } | { key: string; kind: 'sec' } | { key: string; kind: 'spell' }

const spelling = (key: string) => spellingItem(key, (id) => findQuestion(id)?.question)

/** The due items that can be shown now, in queue order: an item gone from the course, or in an open quiz, is left out. */
function readyItems(keys: string[], s: ReviewState) {
  const alternates = features().reviewAlternates
  return keys.flatMap((key): { key: string; card?: ReviewItem; versions: string[] }[] => {
    if (key.startsWith('term:')) return getTerm(key.slice(5)) ? [{ key, card: { key, kind: 'term', term: key.slice(5) }, versions: [] }] : []
    if (key.startsWith('sec:')) return findSection(key.slice(4)) ? [{ key, card: { key, kind: 'sec' }, versions: [] }] : []
    if (key.startsWith('spell:')) return spelling(key) ? [{ key, card: { key, kind: 'spell' }, versions: [] }] : []
    // Only questions the learner has already met take part (review-select.ts).
    const versions = reviewVersions(key, findQuestion, courseQuestions(), s, { alternates })
    return versions.length ? [{ key, versions }] : []
  })
}

/**
 * One session: the first `size` items ready. Each question item shows, among the questions with the same skill,
 * the one not seen for the longest, at the level the item reached (byLevel), and no question is shown twice. `key` is the queue item that the answer
 * schedules; `show` is the question on screen.
 */
function reviewSession(keys: string[], s: ReviewState & { srs: Record<string, { box: number }> }, size: number): ReviewItem[] {
  const boxOf = (key: string) => s.srs[key]?.box ?? 0
  const items = readyItems(keys, s).slice(0, size)
  const answered = lastAnswered()
  const seen = (id: string) => answered.get(id) ?? ''
  const advanced = (id: string) => !!findQuestion(id)?.question.advanced
  const shows = assignShows(
    items
      .filter((x) => !x.card)
      .map((x) => ({
        key: x.key,
        versions: byLevel(byLeastSeen(x.versions, seen, (id) => isReviewOnly(findQuestion(id))), boxOf(x.key), advanced, seen),
      })),
  )
  return items.flatMap((x): ReviewItem[] => {
    if (x.card) return [x.card]
    const show = shows.get(x.key)
    return show ? [{ key: x.key, kind: 'q', show }] : []
  })
}

export function ReviewPage() {
  const [round, setRound] = useState(0)
  return <ReviewRound key={round} onAgain={() => setRound(round + 1)} />
}

function ReviewRound({ onAgain }: { onAgain: () => void }) {
  const p = useProgress()
  // The session's items are fixed when it starts, so answering doesn't reshuffle the queue.
  const [queue] = useState(() => reviewSession(dueQuestionIds(p), p, p.reviewSize ?? SESSION_SIZE))
  // An answer moves its queue item once: a second tap before the screen updates does nothing.
  const answeredKeys = useRef(new Set<string>())
  const [i, setI] = useState(0)
  /** The furthest item reached: the learner may go back to the ones before it. */
  const [last, setLast] = useState(0)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const topRef = useRef<HTMLDivElement>(null)
  useAnswering(i < queue.length)
  // Learning memory (off by default): the question shown, and the queue item it was shown for.
  // Going back shows an earlier answer and opens no new attempt, so this follows the furthest item, not the screen.
  const shown = queue[last]
  const remember = useAttempt(
    shown?.kind === 'q' && !(shown.key in results) ? { item: shown.show, mode: 'review', queue: shown.key } : null,
  )

  const total = Object.keys(p.srs).length
  if (!queue.length) {
    const next = nextReviewDate(p)
    return (
      <main className="page tool">
        <BackBar title="תרגול יומי" />
        <Owl mood="celebrate" size={96} line={owlLine('All caught up!', 'הכול מעודכן!')} />
        <div className="card review-empty">
          {total === 0 ? (
            <p>
              שאלות שענית עליהן בתרגול ובמבדקים נכנסות לכאן, וחוזרות במרווחים שהולכים וגדלים: אחרי יום, שלושה ימים,
              שבוע ועוד. שאלה שטעית בה חוזרת מהר יותר, ושאלה שזכרת לאורך כחודשיים יוצאת מהמחזור.
            </p>
          ) : (
            <p>לא נותרו שאלות להיום.{next ? ` החזרה הבאה: ${formatDate(next)}.` : ''}</p>
          )}
        </div>
        <button className="btn primary block" onClick={() => goApp('')}>
          לבית
        </button>
        <ReviewStats />
      </main>
    )
  }

  const right = Object.values(results).filter(Boolean).length
  if (i >= queue.length) {
    const waiting = moreLabel(readyItems(dueQuestionIds(p), p).length)
    // Practice is offered only while something waits; when all is done the screen says so, and leads home.
    const elsewhere = !waiting && dueTotal() > 0
    return (
      <main className="page tool">
        <BackBar title="תרגול יומי" />
        <div className="done">
          <Owl mood="review" size={140} line={owlLine('Nice work!', 'עבודה יפה!')} />
          <h1>{waiting ? 'סיימת את הסבב' : elsewhere ? 'סיימת את התרגול היומי בקורס הזה' : 'לא נותרו שאלות להיום'}</h1>
          <p className="lede">
            {right} מתוך {queue.length} נכונות
          </p>
          {waiting && <p className="meta">{waiting}. אפשר להמשיך עכשיו או ביום אחר.</p>}
          <div className="done-actions">
            {waiting && (
              <button className="btn primary block" onClick={onAgain}>
                לעוד סבב
              </button>
            )}
            {elsewhere && (
              <button className="btn primary block" onClick={() => goApp('practice')}>
                לשאלות בקורסים אחרים
              </button>
            )}
            <button className={`btn block${waiting || elsewhere ? '' : ' primary'}`} onClick={() => goApp('')}>
              לבית
            </button>
          </div>
        </div>
      </main>
    )
  }

  const show = (to: number) => {
    setI(to)
    setLast(Math.max(last, to))
    scrollTo(0, 0)
  }
  const record = (item: ReviewItem, ok: boolean) => {
    if (answeredKeys.current.has(item.key)) return
    answeredKeys.current.add(item.key)
    setResults((r) => ({ ...r, [item.key]: ok }))
    if (item.kind === 'q') remember(ok, 'none')
    reviewAnswer(item.key, ok)
  }

  const draw = (item: ReviewItem): { where: string; body: ReactNode } => {
    const answered = item.key in results
    const onAnswer = (ok: boolean) => record(item, ok)
    let body: ReactNode
    let where = ''
    if (item.kind === 'q') {
      const located = findQuestion(item.show)!
      where = `שיעור ${located.lesson.number}`
      body = <LoneQuestion located={located} kind="review" onAnswer={onAnswer} />
    } else if (item.kind === 'spell') {
      where = 'איות'
      body = <ReviewSpelling {...spelling(item.key)!} onAnswer={onAnswer} />
    } else if (item.kind === 'term') {
      const g = getTerm(item.term)!
      where = 'מושג'
      body = (
        <RecallCard
          prompt={
            <>
              מה פירוש המונח <strong>{g.term}</strong>{' '}
              <bdi dir="ltr" className="en">
                ({g.en})
              </bdi>
              ?
            </>
          }
          reveal="הצג הגדרה"
          answered={answered}
          onAnswer={onAnswer}
        >
          <Blocks blocks={g.blocks} />
        </RecallCard>
      )
    } else {
      const { lesson, section } = findSection(item.key.slice(4))!
      where = `שיעור ${lesson.number}`
      body = (
        <RecallCard
          prompt={
            <>
              נסה להיזכר: מה עיקר הקטע <strong>״{section.heading.replace(/\*\*/g, '')}״</strong> מהשיעור ״{lesson.title}״?
            </>
          }
          reveal="הצג את הקטע"
          answered={answered}
          onAnswer={onAnswer}
        >
          <Blocks blocks={section.blocks} />
        </RecallCard>
      )
    }
    return { where, body }
  }

  return (
    <div className="lesson-shell">
      <BackBar title="תרגול יומי" />
      <main className="page lesson" ref={topRef}>
        {i === 0 && <Owl mood="review" size={88} line={owlLine('Remember this one?', 'זוכרים את זה?')} />}
        <div className="q-progress">
          <p className="eyebrow">
            פריט {i + 1} מתוך {queue.length} · {draw(queue[i]).where}
          </p>
          <ol className="dots" aria-hidden="true">
            {queue.map((x, k) => (
              <li
                key={x.key}
                className={`${x.key in results ? (results[x.key] ? 'right' : 'wrong') : ''}${k === i ? ' current' : ''}`}
              />
            ))}
          </ol>
        </div>
        {/* The items already seen stay drawn, out of sight, so going back finds the answer and its explanation. */}
        {queue.slice(0, last + 1).map((x, k) => (
          <div key={x.key} hidden={k !== i}>
            {draw(x).body}
          </div>
        ))}
      </main>
      {/* at-questions: on a computer the plain bar is hidden, since a lesson has its buttons at the top; here it is the only way on. */}
      <footer className="step-nav at-questions">
        <button className="btn" disabled={i === 0} onClick={() => show(i - 1)}>
          <span aria-hidden="true">→</span> הקודם
        </button>
        <button className="btn" onClick={() => goApp('')}>
          לבית
        </button>
        <button className="btn primary" disabled={!(queue[i].key in results)} onClick={() => show(i + 1)}>
          {i + 1 < queue.length ? 'הבא' : 'סיום'} <span aria-hidden="true">←</span>
        </button>
      </footer>
    </div>
  )
}

/** One question outside its lesson, with one try and then the explanation: in review, and in the practice after an exam. */
export function LoneQuestion({ located, kind, onAnswer }: { located: Located; kind: LogKind; onAnswer: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<string>()
  const [answered, setAnswered] = useState(false)
  const settle = (ok: boolean) => {
    setAnswered(true)
    onAnswer(ok)
  }
  // One try: a second tap before the screen updates does nothing.
  const done = useRef(false)
  const q = located.question
  // No lesson title or skill label before the answer: they name the rule being tested. The label comes after it.
  // The case stays, since it holds the facts; a question about numbered lines of it shows just those lines.
  const context = reviewContext(located)
  return (
    <>
      {q.advanced && <p className="q-level">שאלה מתקדמת</p>}
      {context?.lines && (
        <div className="card cited-lines">
          <p className="eyebrow">{context.label}</p>
          <div className="prose">
            <Blocks blocks={context.blocks} />
          </div>
        </div>
      )}
      {context && !context.lines && (
        <details className="disclosure">
          <summary>{context.label}</summary>
          <div className="disclosure-body prose">
            <Blocks blocks={context.blocks} />
          </div>
        </details>
      )}
      {q.type !== 'choice' ? (
        <ReviewTable q={q} kind={kind} onAnswer={settle} />
      ) : (
        <ReviewChoice
          q={q}
          chosen={picked}
          onPick={(id) => {
            if (done.current) return
            done.current = true
            setPicked(id)
            logChoice(q, kind, id)
            settle(id === q.answerId)
          }}
        />
      )}
      {answered && q.skill && (
        <p className="meta review-topic">
          הנושא: <Inline text={q.skill} />
        </p>
      )}
    </>
  )
}

function ReviewChoice({ q, chosen, onPick }: { q: Question; chosen: string | undefined; onPick: (id: string) => void }) {
  const answered = !!chosen
  const correct = chosen === q.answerId
  return (
    <fieldset className="card question">
      <legend className="sr-only">שאלת חזרה</legend>
      <div className="prose q-prompt">
        <Blocks blocks={q.prompt} />
      </div>
      <div className="options" role="radiogroup" aria-label="תשובות">
        {q.options.map((o) => {
          const isAnswer = o.id === q.answerId
          const state = answered ? (isAnswer ? 'right' : chosen === o.id ? 'wrong' : 'other') : ''
          return (
            <div key={o.id} className={`option ${state}`}>
              <button
                role="radio"
                aria-checked={chosen === o.id}
                aria-label={`${o.label} ${o.text.replace(/\*\*/g, '')}`}
                disabled={answered}
                className="option-btn"
                onClick={() => onPick(o.id)}
              >
                <span className="opt-label" aria-hidden="true">
                  {o.label}
                </span>
                <span className="opt-text" {...ltr(o.text)}>
                  <Inline text={o.text} />
                </span>
                {state === 'right' && <span className="sr-only">{chosen === o.id ? 'נכון' : 'התשובה הנכונה'}</span>}
                {state === 'wrong' && <span className="sr-only">לא נכון</span>}
              </button>
            </div>
          )
        })}
      </div>
      {answered && (
        <div className={`verdict ${correct ? 'right' : 'wrong'}`} aria-live="polite">
          <p className="verdict-line">{correct ? 'נכון!' : 'לא מדויק.'}</p>
          <OptionWhy
            items={q.options
              .filter((o) => o.id === q.answerId || o.id === chosen)
              .map((o) => ({ label: o.label, text: q.feedback[o.id] ?? '', correct: o.id === q.answerId }))}
          />
          {q.principle && (
            <Principle text={q.principle} />
          )}
        </div>
      )}
    </fieldset>
  )
}

/** Recall, then compare: for saved concepts and sections. The learner grades themself. */
function RecallCard({
  prompt,
  reveal,
  answered,
  onAnswer,
  children,
}: {
  prompt: ReactNode
  reveal: string
  answered: boolean
  onAnswer: (ok: boolean) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card question recall-card">
      <p className="recall-prompt">{prompt}</p>
      {!open ? (
        <>
          <p className="meta">נסה לענות לעצמך, במילים שלך, ורק אז פתח.</p>
          <button className="btn primary" onClick={() => setOpen(true)}>
            {reveal}
          </button>
        </>
      ) : (
        <>
          <div className="prose recall-body">{children}</div>
          {!answered ? (
            <div className="recall-grade" role="group" aria-label="איך הלך?">
              <button className="btn" onClick={() => onAnswer(false)}>
                לא ידעתי
              </button>
              <button className="btn primary" onClick={() => onAnswer(true)}>
                ידעתי
              </button>
            </div>
          ) : (
            <p className="meta" aria-live="polite">
              נרשם.
            </p>
          )}
        </>
      )}
    </div>
  )
}

function ReviewStats() {
  const p = useProgress()
  const { boxes, retired } = useMemo(() => {
    const b = [0, 0, 0, 0, 0]
    const items = Object.values(p.srs)
    const inReview = items.filter((s) => !isRetired(s))
    inReview.forEach((s) => b[Math.min(s.box, 4)]++)
    return { boxes: b, retired: items.length - inReview.length }
  }, [p.srs])
  const total = boxes.reduce((a, b) => a + b, 0)
  if (!total && !retired) return null
  const labels = ['חדשות', 'בתרגול', 'מתבססות', 'יציבות', 'שולטות']
  return (
    <section className="card" aria-label="מצב השאלות בחזרה">
      <p className="eyebrow">{total} פריטים בחזרה</p>
      <ul className="box-stats">
        {boxes.map((n, i) => (
          <li key={i}>
            <span className="box-n">{n}</span>
            <span className="meta">{labels[i]}</span>
          </li>
        ))}
      </ul>
      {retired > 0 && <p className="meta">{retired === 1 ? 'פריט אחד סיים' : `${retired} פריטים סיימו`} את מחזור החזרות.</p>}
    </section>
  )
}
