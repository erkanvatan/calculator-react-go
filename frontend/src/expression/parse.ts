import { ExpressionError, type Range } from './errors.ts'
import { toKeySymbols } from './symbols.ts'
import { tokenize, type Token } from './tokenize.ts'

// Both are named after the API endpoints.
export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'power'
export type UnaryOperation = 'sqrt' | 'percentage'

export type Expression =
  | { kind: 'number'; value: number }
  | { kind: 'unary'; operation: UnaryOperation; operand: Expression }
  | { kind: 'binary'; operation: BinaryOperation; left: Expression; right: Expression }

const MAX_LENGTH = 100

const SUM_OPERATIONS = new Map<string, BinaryOperation>([
  ['+', 'add'],
  ['−', 'subtract'],
])

const PRODUCT_OPERATIONS = new Map<string, BinaryOperation>([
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
    operations: Map<string, BinaryOperation>,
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
      return parsePower()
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

  function parsePower(): Expression {
    const left = parsePercentage()
    if (tokens[position]?.text !== '^') {
      return left
    }
    position++
    // Not parsePower: an exponent may be negative. It gets back here, which makes ^ go right to left.
    return { kind: 'binary', operation: 'power', left, right: parseUnary() }
  }

  function parsePercentage(): Expression {
    let operand = parsePrimary()
    while (tokens[position]?.text === '%') {
      position++
      operand = { kind: 'unary', operation: 'percentage', operand }
    }
    return operand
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
      return parseRestOfBrackets()
    }
    if (token.text === 'sqrt') {
      if (tokens[position]?.text !== '(') {
        throw missingOpeningBracket(token.start + token.text.length)
      }
      position++
      return { kind: 'unary', operation: 'sqrt', operand: parseRestOfBrackets() }
    }
    throw missingNumber(tokens[position - 2], token)
  }

  /** Reads what comes after an opening bracket, up to and including the closing one. */
  function parseRestOfBrackets(): Expression {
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

  function missingOperator(): ExpressionError {
    const { text, start } = tokens[position]
    return new ExpressionError(`Missing operator before "${text}"`, cursorAt(start))
  }

  const expression = parseSum()
  if (tokens[position]?.text === ')') {
    throw missingOpeningBracket(tokens[position].start)
  }
  if (position < tokens.length) {
    throw missingOperator()
  }
  return expression
}

function missingNumber(before: Token | undefined, token: Token): ExpressionError {
  if (before === undefined) {
    return token.text === ')'
      ? missingOpeningBracket(token.start)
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

function missingOpeningBracket(position: number): ExpressionError {
  return new ExpressionError('Missing opening bracket', cursorAt(position))
}

/** Selects nothing, because what is missing must not replace what is there. */
function cursorAt(position: number): Range {
  return { start: position, end: position }
}
