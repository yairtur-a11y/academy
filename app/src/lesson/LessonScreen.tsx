import { AnswerFields } from './AnswerFields'
import { useMemo } from 'react'
import { Owl, owlLine } from '../ui/Owl'
import { type Lesson, type Screen } from '../content'
import { setWriting, toggleCriterion, useProgress } from '../storage/progress'
import { Blocks, Inline, markTerms } from '../ui/Text'
import { PracticeTable } from './TruthTable'
import { SocraticBefore } from './SocraticCard'
import { BookBlocks, explainParts } from './Book'
import { QuestionProgress } from './LessonFrame'
import { PracticeQuestion, QuizQuestion, QuizSubmit } from './LessonQuestions'

export function ScreenBody({
  lesson,
  screen,
  screens,
  goTo,
  part,
}: {
  lesson: Lesson
  screen: Screen
  screens: Screen[]
  goTo: (i: number) => void
  /** Book mode: which page of this screen. Undefined shows the whole screen. */
  part?: number
}) {
  switch (screen.kind) {
    case 'opening':
      return (
        <section aria-label="פתיחה">
          <div className="prose">
            <Blocks blocks={lesson.opening} />
          </div>
          {lesson.recall && (
            <div className="recall card">
              <p className="eyebrow">שחזור מהשיעור הקודם</p>
              <div className="prose">
                <Blocks blocks={lesson.recall.prompt} />
              </div>
              <details className="disclosure">
                <summary>הצג תשובה</summary>
                <div className="disclosure-body prose">
                  <Blocks blocks={lesson.recall.answer} />
                </div>
              </details>
            </div>
          )}
        </section>
      )
    case 'explain':
      return (
        <>
          {!part && <Owl mood="hint" size={80} start line={owlLine("Here's the key idea.", 'הנה העיקר.')} />}
          {!part && lesson.mode === 'practice' && <SocraticBefore lessonId={lesson.id} />}
          <Explain lesson={lesson} part={part} />
        </>
      )
    case 'example': {
      const ex = lesson.example!
      const title = `דוגמה מודרכת${ex.subtitle ? ` · ${ex.subtitle}` : ''}`
      // The worked example and its "נסה בעצמך" carry their own owl and label (in every course, layout and look).
      return (
        <section aria-label="דוגמה מודרכת" className="prose book-marked">
          <BookBlocks blocks={ex.blocks} worked={title} />
          {ex.enrichment && <BookBlocks blocks={[{ t: 'details', summary: `להעמקה: ${ex.enrichment.summary}`, blocks: ex.enrichment.blocks }]} />}
        </section>
      )
    }
    case 'case':
      return (
        <section aria-label="המקרה">
          <h2 className="step-title">המקרה</h2>
          <div className="prose case">
            <Blocks blocks={lesson.caseText} />
          </div>
          <p className="meta">אפשר לחזור לשלב הזה בכל רגע בזמן המבדק.</p>
        </section>
      )
    case 'practice': {
      const q = lesson.questions[screen.q]
      const n = screen.q + 1
      const total = lesson.questions.length
      return (
        <section aria-label={`שאלה ${n} מתוך ${total}`}>
          {screen.q === 0 && lesson.mode === 'practice' && (
            <Owl mood="thinking" size={72} start line={owlLine('Your turn!', 'עכשיו תורך!')} />
          )}
          <QuestionProgress lesson={lesson} current={screen.q} screens={screens} goTo={goTo} />
          {/* Book mode: the case is a page of its own, so each question can open it in place. */}
          {part !== undefined && lesson.caseText.length > 0 && (
            <details className="disclosure case-peek">
              <summary>הצג את המקרה</summary>
              <div className="disclosure-body prose case">
                <Blocks blocks={lesson.caseText} />
              </div>
            </details>
          )}
          {/* Practice needs no instructions (the Markdown intros describe the old "open feedback" flow); a quiz shows its intro. */}
          {screen.q === 0 &&
            (lesson.mode === 'practice' ? null : (
              lesson.practiceIntro.length > 0 && (
                <div className="prose muted">
                  <Blocks blocks={lesson.practiceIntro} />
                </div>
              )
            ))}
          {lesson.mode === 'check' ? (
            <QuizQuestion key={q.id} q={q} n={n} total={total} />
          ) : (
            q.type !== 'choice' ? (
              <PracticeTable key={q.id} q={q} />
            ) : (
              <PracticeQuestion key={q.id} q={q} n={n} total={total} />
            )
          )}
        </section>
      )
    }
    case 'submit':
      return <QuizSubmit lesson={lesson} screens={screens} goTo={goTo} />
    case 'transfer':
      return <Transfer lesson={lesson} />
  }
}

/** The reading step. Glossary terms link on first appearance; enrichment cards come last. */
function Explain({ lesson, part }: { lesson: Lesson; part?: number }) {
  const sections = useMemo(() => {
    const seen = new Set<string>()
    return lesson.explain.map((s) => ({ ...s, blocks: markTerms(s.blocks, seen) }))
  }, [lesson])
  if (part !== undefined) {
    const x = explainParts(lesson)[part]
    if (!x) return null
    return (
      <section className="prose reading book-marked" aria-label="הסבר">
        {x.pieces.map(({ s, from, to }) => (
          <section key={`${s}.${from}`} data-sec={s}>
            <div className="section-head">
              <h2>
                <Inline text={sections[s].heading} />
                {from > 0 && <span className="cont"> (המשך)</span>}
              </h2>
            </div>
            <BookBlocks blocks={sections[s].blocks.slice(from, to)} />
          </section>
        ))}
        {x.enrich && (
          <div className="enrichments">
            {lesson.enrichments.map((e, i) => (
              <details key={i} className="disclosure enrichment">
                <summary>
                  <span className="tag">העשרה</span>
                  <span className="summary-text">
                    <Inline text={e.title} />
                  </span>
                </summary>
                <div className="disclosure-body prose">
                  <Blocks blocks={e.blocks} />
                </div>
              </details>
            ))}
            <p className="meta">כרטיסי ההעשרה אינם חובה. אפשר לדלג עליהם ולהמשיך.</p>
          </div>
        )}
      </section>
    )
  }
  return (
    <section className="prose reading" aria-label="הסבר">
      {sections.map((s, i) => (
        <section key={i} data-sec={i}>
          <div className="section-head">
            <h2>
              <Inline text={s.heading} />
            </h2>
          </div>
          <BookBlocks blocks={s.blocks} />
        </section>
      ))}
      {lesson.enrichments.length > 0 && (
        <div className="enrichments">
          {lesson.enrichments.map((e, i) => (
            <details key={i} className="disclosure enrichment">
              <summary>
                <span className="tag">העשרה</span>
                <span className="summary-text">
                  <Inline text={e.title} />
                </span>
              </summary>
              <div className="disclosure-body prose">
                <Blocks blocks={e.blocks} />
              </div>
            </details>
          ))}
          <p className="meta">כרטיסי ההעשרה אינם חובה. אפשר להמשיך גם בלי לפתוח אותם.</p>
        </div>
      )}
    </section>
  )
}

function Transfer({ lesson }: { lesson: Lesson }) {
  const p = useProgress()
  const text = p.writing[lesson.id] ?? ''
  const ticks = p.criteria[lesson.id] ?? []
  const t = lesson.transfer
  if (!t) return null
  // A task that ends with a numbered list of questions gets an answer field per question.
  const last = t.prompt[t.prompt.length - 1]
  const asked = last && last.t === 'ol' && last.items.length >= 2 ? last.items : null
  return (
    <section aria-label="משימת יישום">
      <h2 className="step-title">משימת יישום</h2>
      <div className="prose">
        <Blocks blocks={asked ? t.prompt.slice(0, -1) : t.prompt} />
      </div>
      {asked ? (
        <AnswerFields key={lesson.id} questions={asked} value={text} onChange={(v) => setWriting(lesson.id, v)} />
      ) : (
        <>
          <label className="write-label" htmlFor="writing">
            התשובה שלך
          </label>
          <textarea
            id="writing"
            className="writing"
            dir="rtl"
            rows={8}
            value={text}
            placeholder="כתוב כאן. הטקסט נשמר במכשיר תוך כדי כתיבה."
            onChange={(e) => setWriting(lesson.id, e.target.value)}
          />
        </>
      )}
      <p className="meta">{text.trim() ? 'נשמר במכשיר' : 'אפשר גם לחשוב על התשובה בלי לכתוב'}</p>

      <details className="disclosure solution">
        <summary>פתרון לדוגמה ובדיקה עצמית</summary>
        <div className="disclosure-body">
          <div className="prose">
            <Blocks blocks={t.solution} />
          </div>
          <section className="self-check" aria-labelledby="self-check">
          <h3 id="self-check">בדיקה עצמית</h3>
          <ul className="criteria">
            {t.criteria.map((c, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!ticks[i]}
                    onChange={() => toggleCriterion(lesson.id, i, t.criteria.length)}
                  />
                  <span>
                    <Inline text={c} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
          </section>
        </div>
      </details>
    </section>
  )
}
