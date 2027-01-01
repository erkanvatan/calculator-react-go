import { ExpressionError } from './errors.ts'

export type Token = { text: string; start: number } & (
  | { kind: 'number'; value: number }
  | { kind: 'symbol' }
)

// A number, a symbol, or any other character, which is an error.
const TOKEN = /([\d.]+)|([−+×÷^%()]|sqrt)|\S/gu

/** Splits the text into numbers and the symbols on the keys. Throws an ExpressionError on anything else. */
export function tokenize(text: string): Token[] {
  return Array.from(text.matchAll(TOKEN), ({ 0: match, 1: number, 2: symbol, index: start }): Token => {
    const range = { start, end: start + match.length }
    if (number !== undefined) {
      const value = Number(number)
      if (Number.isNaN(value)) {
        throw new ExpressionError(`"${number}" is not a valid number`, range)
      }
      return { kind: 'number', text: match, start, value }
    }
    if (symbol !== undefined) {
      return { kind: 'symbol', text: match, start }
    }
    throw new ExpressionError(
      match === ',' ? 'Leave out the commas' : `Unexpected character "${match}"`,
      range,
    )
  })
}
