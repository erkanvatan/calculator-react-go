import { ExpressionError } from './errors.ts'

export type Token = { text: string; start: number } & (
  | { kind: 'number'; value: number }
  | { kind: 'symbol' }
)

// A number, a symbol, or any other character, which is an error.
const TOKEN = /([\d.]+)|([−+×÷^%()√])|\S/gu

/** Splits the text into numbers and the symbols on the keys. Throws an ExpressionError on anything else. */
export function tokenize(text: string): Token[] {
  return Array.from(text.matchAll(TOKEN), ({ 0: match, 1: number, 2: symbol, index: start }): Token => {
    const range = { start, end: start + match.length }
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
      match === ',' ? 'Use a dot for decimals, and no commas in thousands' : `Remove "${match}"`,
      range,
    )
  })
}
