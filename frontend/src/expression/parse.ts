import { ExpressionError } from './errors.ts'
import { tokenize } from './tokenize.ts'

/** Named after the API endpoints. */
export type Operation = 'add' | 'subtract' | 'multiply' | 'divide'

export type Expression =
  | { kind: 'number'; value: number }
  | { kind: 'binary'; operation: Operation; left: Expression; right: Expression }

const MAX_LENGTH = 100

const SUM_OPERATIONS = new Map<string, Operation>([
  ['+', 'add'],
  ['-', 'subtract'],
])

const PRODUCT_OPERATIONS = new Map<string, Operation>([
  ['*', 'multiply'],
  ['×', 'multiply'],
  ['/', 'divide'],
  ['÷', 'divide'],
])

/**
 * Turns the text into a tree. Throws an ExpressionError if any part of it is invalid.
 *
 * There is one function per precedence level, from loosest to tightest.
 */
export function parse(text: string): Expression {
  if (text.length > MAX_LENGTH) {
    throw new ExpressionError(`Expression is too long (${MAX_LENGTH} characters at most)`)
  }
  const tokens = tokenize(text)
  if (tokens.length === 0) {
    throw new ExpressionError('Enter an expression')
  }
  let position = 0

  function parseSum(): Expression {
    return parseLeftToRight(SUM_OPERATIONS, parseProduct)
  }

  function parseProduct(): Expression {
    return parseLeftToRight(PRODUCT_OPERATIONS, parseUnary)
  }

  function parseLeftToRight(
    operations: Map<string, Operation>,
    parseOperand: () => Expression,
  ): Expression {
    let left = parseOperand()
    for (;;) {
      const operation = operations.get(tokens[position]?.text)
      if (operation === undefined) {
        return left
      }
      position++
      left = { kind: 'binary', operation, left, right: parseOperand() }
    }
  }

  function parseUnary(): Expression {
    if (tokens[position]?.text !== '-') {
      return parsePrimary()
    }
    position++
    const startsWithNumber = tokens[position]?.kind === 'number'
    const operand = parseUnary()
    // Only a plain number becomes negative. Brackets and a second minus are operations,
    // and the backend does all of those.
    if (startsWithNumber && operand.kind === 'number') {
      return { kind: 'number', value: -operand.value }
    }
    return {
      kind: 'binary',
      operation: 'subtract',
      left: { kind: 'number', value: 0 },
      right: operand,
    }
  }

  function parsePrimary(): Expression {
    const token = tokens[position]
    if (token === undefined) {
      throw new ExpressionError('The expression is incomplete')
    }
    position++
    if (token.kind === 'number') {
      return { kind: 'number', value: token.value }
    }
    if (token.text === '(') {
      const inner = parseSum()
      if (tokens[position] === undefined) {
        throw new ExpressionError('Missing closing bracket')
      }
      if (tokens[position].text !== ')') {
        throw missingOperator()
      }
      position++
      return inner
    }
    throw new ExpressionError(`Unexpected "${token.text}"`)
  }

  function missingOperator(): ExpressionError {
    return new ExpressionError(`Missing operator before "${tokens[position].text}"`)
  }

  const expression = parseSum()
  if (tokens[position]?.text === ')') {
    throw new ExpressionError('Missing opening bracket')
  }
  if (position < tokens.length) {
    throw missingOperator()
  }
  return expression
}
