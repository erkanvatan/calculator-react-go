import { ExpressionError } from './errors.ts'

export type Token = { text: string; start: number } & (
  | { kind: 'number'; value: number }
  | { kind: 'symbol' }
)

const SYMBOLS = '−+×÷^%()√'

// Numbers as other programs show them. A single comma can also be a decimal comma, so that is not one of these.
const SPACED = /\d+(?: \d{3})+(?!\d)(?:\.\d*)?/
const WITH_COMMAS = /\d+(?:,\d+){2,}(?:\.\d*)?/

// After those: a number, a symbol, or a comma or a run of any other characters, which are errors.
const TOKEN = new RegExp(
  `(${SPACED.source})|(${WITH_COMMAS.source})|([\\d.]+)|([${SYMBOLS}])|,|[^\\s\\d.,${SYMBOLS}]+`,
  'gu',
)

/** A longer one would need more lines in the message, and push the keys down. */
const MAX_SHOWN = 20

/** Splits the text into numbers and the symbols on the keys. Throws an ExpressionError on anything else. */
export function tokenize(text: string): Token[] {
  return Array.from(text.matchAll(TOKEN), (found): Token => {
    const [match, spaced, withCommas, number, symbol] = found
    const start = found.index
    const range = { start, end: start + match.length }
    // Only the first one, so that Backspace removes it, and an operator takes its place.
    const separator = start + match.search(/[ ,]/)
    const separatorRange = { start: separator, end: separator + 1 }
    if (spaced !== undefined) {
      const shown = shorten(spaced)
      const message =
        spaced.split(' ').length > 2
          ? `Remove the spaces in "${shown}", or add operators`
          : `Remove the space in "${shown}", or add an operator`
      throw new ExpressionError(message, separatorRange)
    }
    if (withCommas !== undefined) {
      throw new ExpressionError(`Remove the commas in "${shorten(withCommas)}"`, separatorRange)
    }
    if (number !== undefined) {
      const value = Number(number)
      if (Number.isNaN(value)) {
        const message = number === '.' ? 'Add a digit to "."' : `Leave only one dot in "${number}"`
        throw new ExpressionError(message, range)
      }
      return { kind: 'number', text: match, start, value }
    }
    if (symbol !== undefined) {
      return { kind: 'symbol', text: match, start }
    }
    throw new ExpressionError(
      match === ',' ? 'Use a dot for decimals, and no commas in thousands' : `Remove "${shorten(match)}"`,
      range,
    )
  })
}

function shorten(text: string): string {
  // Not `slice` on the text, which can cut an emoji in half.
  const characters = Array.from(text)
  return characters.length > MAX_SHOWN ? `${characters.slice(0, MAX_SHOWN).join('')}…` : text
}
