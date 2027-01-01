import { ExpressionError } from './errors.ts'

export type Token =
  | { kind: 'number'; text: string; value: number }
  | { kind: 'symbol'; text: string }

// A number, a symbol, or any other character, which is an error.
const TOKEN = /([\d.]+)|([-+*/×÷()])|\S/gu

/** Splits the text into numbers and symbols. Throws an ExpressionError on anything else. */
export function tokenize(text: string): Token[] {
  return Array.from(text.matchAll(TOKEN), ([match, number, symbol]): Token => {
    if (number !== undefined) {
      const value = Number(number)
      if (Number.isNaN(value)) {
        throw new ExpressionError(`"${number}" is not a valid number`)
      }
      return { kind: 'number', text: number, value }
    }
    if (symbol !== undefined) {
      return { kind: 'symbol', text: symbol }
    }
    throw new ExpressionError(`Unexpected character "${match}"`)
  })
}
