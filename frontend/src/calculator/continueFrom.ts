import { toKeySymbols } from '../expression/symbols.ts'
import { formatResult } from './formatResult.ts'

/**
 * Gives the text to put in front of what someone types right after an answer, as calculators do:
 * an operator carries on from the answer, and a number or a typed root starts again.
 */
export function continueFrom(text: string, answer: number, added: string): string {
  // The "s" is for "sqrt", because a keyboard sends one letter at a time.
  if (/^\s*[\d.(√s]/i.test(added)) {
    return ''
  }
  const operand = typeable(answer) ?? `(${text.trim()})`
  // These bind tighter than a minus: without the brackets, −3 and then ^2 gives −9.
  const needsBrackets = operand.startsWith('−') && /^\s*[\^%]/.test(added)
  return needsBrackets ? `(${operand})` : operand
}

/** What the root key makes of an answer. The bracket is closed, or a digit typed next would change the answer in it. */
export function rootOf(text: string, answer: number): string {
  return `√(${typeable(answer) ?? text.trim()})`
}

/**
 * The answer with all its digits, so that 1÷3 and then ×3 gives 1 and not 0.999999999999.
 * An answer with a power of ten cannot be typed, so then the old expression has to stand in for it.
 */
function typeable(answer: number): string | undefined {
  const { text: shown, isRounded } = formatResult(answer)
  const digits = isRounded ? toKeySymbols(String(answer)) : shown
  return /[e^]/.test(digits) ? undefined : digits
}
