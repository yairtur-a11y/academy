// The question above the answers, in every lesson, quiz, exam and practice: the facts, and in bold what is asked.
import type { Block } from '../content'
import { Blocks } from '../ui/Text'
import { askAt } from './prompt-core.ts'

export function Prompt({ blocks }: { blocks: Block[] }) {
  const at = askAt(blocks)
  return (
    <div className="prose q-prompt">
      <Blocks blocks={at < 0 ? blocks : blocks.slice(0, at)} />
      {at >= 0 && (
        <>
          <div className="q-ask">
            <Blocks blocks={[blocks[at]]} />
          </div>
          <Blocks blocks={blocks.slice(at + 1)} />
        </>
      )}
    </div>
  )
}
