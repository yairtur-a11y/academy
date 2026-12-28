import { useState } from 'react'
import { joinAnswers, splitAnswers } from './answer-fields'
import { Inline } from '../ui/Text'

/** One answer field per numbered question. The parent keeps a single text (see answer-fields.ts). */
export function AnswerFields({
  questions,
  value,
  onChange,
  readOnly,
  rows = 3,
  className = 'writing',
}: {
  questions: string[]
  value: string
  onChange: (text: string) => void
  readOnly?: boolean
  rows?: number
  className?: string
}) {
  // Split once: re-splitting on every keystroke could move text between fields while it is typed.
  const [parts, setParts] = useState(() => splitAnswers(value, questions.length))
  return (
    <ol className="answer-fields">
      {questions.map((q, i) => (
        <li key={i}>
          <label>
            <span className="answer-q">
              <span className="answer-n">{i + 1}.</span> <Inline text={q} />
            </span>
            <textarea
              className={className}
              dir="rtl"
              rows={rows}
              value={parts[i] ?? ''}
              readOnly={readOnly}
              onChange={(e) => {
                const next = parts.slice()
                next[i] = e.target.value
                setParts(next)
                onChange(joinAnswers(next))
              }}
            />
          </label>
        </li>
      ))}
    </ol>
  )
}
