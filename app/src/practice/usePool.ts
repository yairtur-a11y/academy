// One pool for the daily and the free practice (the owner, 30.12.2026): the questions of the course and its bank.
// A question answered in one of them counts as seen in the other. The daily practice chooses the idea by its date;
// in the free practice the learner chooses.
import { useEffect, useState } from 'react'
import { courseQuestions, findBankQuestion, findQuestion, loadBank } from '../content'
import type { Located } from './review-select.ts'

/** Null while the bank loads. Without it (a failed load) the course's own questions are still here. */
export function usePool(): Located[] | null {
  const [bank, setBank] = useState<Located[] | null>(null)
  useEffect(() => {
    let here = true
    loadBank().then(
      (b) => here && setBank(b),
      () => here && setBank([]),
    )
    return () => {
      here = false
    }
  }, [])
  return bank && [...courseQuestions(), ...bank]
}

export const findInPool = (id: string): Located | undefined => findQuestion(id) ?? findBankQuestion(id)
