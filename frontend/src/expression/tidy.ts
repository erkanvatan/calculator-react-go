import type { Range } from './errors.ts'
import { lengthWithoutSpaces, toKeySymbols } from './symbols.ts'

/** Reads the symbols people type or paste. Drops a "=" at the end, which is what submitting is for. */
export function clean(typed: string): string {
  return typedSymbols(typed).replace(/=\s*$/, '')
}

/** Also reads 5² as 5^2, because on Linux a ^ that waits for the next letter turns a 2 into ². */
function typedSymbols(typed: string): string {
  return toKeySymbols(
    typed.replace(/[⁰¹²³⁴-⁾]+/g, (raised) => `^${raised.normalize('NFKC')}`),
  )
}

/**
 * Cleans up what is in the field and puts spaces around the operators, so a long expression
 * wraps there and not inside a number. Moves the cursor along with the text around it.
 */
export function tidy(typed: string, cursor: number) {
  let before = typed.slice(0, cursor)
  const after = typed.slice(cursor)
  // Like the root key, which types the bracket too.
  const completesRoot = /sqrt$/i.test(before) && !/^\s*\(/.test(after)
  if (completesRoot) {
    before += '('
  }
  const text = spaceOut(clean(before + after))
  return { text, cursor: cursorAfter(text, before), completesRoot }
}

function spaceOut(text: string): string {
  return (
    text
      // Keeps a space inside a number, or 1 1÷2 would turn into 11÷2. At the end, more digits may follow.
      .replace(/\s+/g, (spaces, at: number) => {
        const next = text[at + spaces.length] ?? '0'
        return /[\d.]/.test(text[at - 1] ?? '') && /[\d.]/.test(next) ? ' ' : ''
      })
      // Not a minus sign, which has no value in front of it.
      .replace(/([\d.)%])([+−×÷])/g, '$1 $2 ')
  )
}

/** Counts without spaces, because those come and go. */
function cursorAfter(text: string, before: string): number {
  let left = lengthWithoutSpaces(typedSymbols(before))
  let cursor = 0
  while (left > 0 && cursor < text.length) {
    if (text[cursor] !== ' ') {
      left--
    }
    cursor++
  }
  const isPastSpace = /\s$/.test(before) || isOperator(text[cursor - 1])
  return cursor > 0 && text[cursor] === ' ' && isPastSpace ? cursor + 1 : cursor
}

/** Moves a cursor between an operator and its space to the outside, where the next number is. */
export function leaveOperator(text: string, cursor: number): number {
  // A minus sign after an operator has a space too, but only in front.
  if (text[cursor - 1] === ' ' && isOperator(text[cursor]) && text[cursor + 1] === ' ') {
    return cursor - 1
  }
  if (isOperator(text[cursor - 1]) && text[cursor] === ' ') {
    return cursor + 1
  }
  return cursor
}

/**
 * Where the text starts that a new one takes the place of. After "5 + ", a × replaces the +, as on other
 * calculators. A minus only does that to a +, where the answer stays the same. 5 × −3 and 5 − −3 need theirs.
 */
export function startOfReplaced(text: string, cursor: number, added: string): number {
  const before = text.slice(0, cursor)
  if (added === '−') {
    return before.endsWith(' + ') ? cursor - 3 : cursor
  }
  const operator = /^[+×÷]$/.test(added) ? / [+−×÷] −?$/.exec(before) : null
  return operator?.index ?? cursor
}

/** What one Backspace or Delete removes. An operator goes together with its spaces, and a root with its bracket. */
export function rangeToDelete(text: string, from: number, direction: 'back' | 'forward'): Range {
  const cursor = leaveOperator(text, from)
  if (direction === 'back') {
    const length = / [+−×÷] $|√\($/.exec(text.slice(0, cursor))?.[0].length ?? 1
    return { start: Math.max(0, cursor - length), end: cursor }
  }
  const length = /^ [+−×÷] /.exec(text.slice(cursor))?.[0].length ?? 1
  return { start: cursor, end: Math.min(text.length, cursor + length) }
}

function isOperator(character = ''): boolean {
  return /[+−×÷]/.test(character)
}
