import { ExpressionError, type Range } from './errors.ts'
import { toKeySymbols } from './symbols.ts'
import { tokenize, type Token } from './tokenize.ts'

/** Named after the API endpoints. */
export type Operation = 'add' | 'subtract' | 'multiply' | 'divide'

export type Expression =
  | { kind: 'number'; value: number }
  | { kind: 'binary'; operation: Operation; left: Expression; right: Expression }

const MAX_LENGTH = 100

const SUM_OPERATIONS = new Map<string, Operation>([
  ['+', 'add'],
  ['−', 'subtract'],
])

const PRODUCT_OPERATIONS = new Map<string, Operation>([
  ['×', 'multiply'],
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
  const tokens = tokenize(toKeySymbols(text))
  if (tokens.length === 0) {
    throw new ExpressionError('Enter an expression')
  }
  let position = 0
  const atEnd = cursorAt(text.length)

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
    if (tokens[position]?.text !== '−') {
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
      throw new ExpressionError(`Add a number after "${tokens[position - 1].text}"`, atEnd)
    }
    position++
    if (token.kind === 'number') {
      return { kind: 'number', value: token.value }
    }
    if (token.text === '(') {
      const inner = parseSum()
      if (tokens[position] === undefined) {
        throw new ExpressionError('Missing closing bracket', atEnd)
      }
      if (tokens[position].text !== ')') {
        throw missingOperator()
      }
      position++
      return inner
    }
    throw missingNumber(tokens[position - 2], token)
  }

  function missingOperator(): ExpressionError {
    const { text, start } = tokens[position]
    return new ExpressionError(`Missing operator before "${text}"`, cursorAt(start))
  }

  const expression = parseSum()
  if (tokens[position]?.text === ')') {
    throw missingOpeningBracket(tokens[position])
  }
  if (position < tokens.length) {
    throw missingOperator()
  }
  return expression
}

function missingNumber(before: Token | undefined, token: Token): ExpressionError {
  if (before === undefined) {
    return token.text === ')'
      ? missingOpeningBracket(token)
      : new ExpressionError(`Add a number before "${token.text}"`, cursorAt(token.start))
  }
  if (before.text === '(' && token.text === ')') {
    return new ExpressionError('Add a number inside the brackets', cursorAt(token.start))
  }
  return new ExpressionError(
    `Add a number between "${before.text}" and "${token.text}"`,
    cursorAt(token.start),
  )
}

function missingOpeningBracket(token: Token): ExpressionError {
  return new ExpressionError('Missing opening bracket', cursorAt(token.start))
}

/** Selects nothing, because what is missing must not replace what is there. */
function cursorAt(position: number): Range {
  return { start: position, end: position }
}
