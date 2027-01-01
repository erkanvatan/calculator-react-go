import { formatResult } from './formatResult.ts'

/**
 * Gives the next expression when someone types right after an answer, as calculators do:
 * an operator carries on from the answer, and a number starts again.
 */
export function continueFrom(text: string, answer: number, added: string): string {
  const startsAgain = /^\s*[\d.(]/.test(added)
  return startsAgain ? added : asOperand(text, answer) + added
}

/**
 * The answer if the screen shows all of it. If not, the old expression in brackets, so that
 * 1÷3 and then ×3 gives 1 and not 0.999999999999.
 */
function asOperand(text: string, answer: number): string {
  const shown = formatResult(answer)
  return Number(shown.replace('−', '-')) === answer ? shown : `(${text.trim()})`
}
