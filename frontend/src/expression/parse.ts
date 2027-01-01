import { cursorAt, ExpressionError, type Range } from './errors.ts'
import { lengthWithoutSpaces } from './symbols.ts'
import { tokenize, type Token } from './tokenize.ts'

// Both are named after the API endpoints.
export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'power'
export type UnaryOperation = 'sqrt' | 'percentage'

/** The range is where it is in the text, to show where the math fails. */
export type Expression = { range: Range } & (
  | { kind: 'number'; value: number }
  | { kind: 'unary'; operation: UnaryOperation; operand: Expression }
  | { kind: 'binary'; operation: BinaryOperation; left: Expression; right: Expression }
  // Its own kind, because it uses the left side twice, and that must not mean solving it twice.
  | { kind: 'percentChange'; operation: BinaryOperation; left: Expression; right: Expression }
)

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
 * Turns text with the symbols on the keys into a tree. Throws an ExpressionError if any part of it is invalid.
 *
 * There is one function per precedence level, from loosest to tightest.
 */
export function parse(text: string): Expression {
  const extra = lengthWithoutSpaces(text) - MAX_LENGTH
  if (extra > 0) {
    throw new ExpressionError(
      `Remove ${extra} ${extra === 1 ? 'character' : 'characters'} (${MAX_LENGTH} at most)`,
      { start: startOfLast(extra, text), end: text.length },
    )
  }
  const tokens = tokenize(text)
  if (tokens.length === 0) {
    throw new ExpressionError('Enter an expression')
  }
  let position = 0
  const atEnd = cursorAt(text.length)

  /** From this token up to the last one that was read. */
  function rangeFrom(first: number): Range {
    const last = tokens[position - 1]
    return { start: tokens[first].start, end: last.start + last.text.length }
  }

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
    const first = position
    let left = parseOperand()
    for (;;) {
      const operation = operations.get(tokens[position]?.text)
      if (operation === undefined) {
        return left
      }
      position++
      const right = parseOperand()
      // A bracket at the end means the percent is on its own, as in 200 + (10%).
      const endsInPercent = tokens[position - 1].text === '%'
      const percent =
        operations === SUM_OPERATIONS && endsInPercent ? withoutPercent(right) : undefined
      left = {
        kind: percent === undefined ? 'binary' : 'percentChange',
        operation,
        left,
        right: percent ?? right,
        range: rangeFrom(first),
      }
    }
  }

  function parseUnary(): Expression {
    if (tokens[position]?.text !== '−') {
      return parsePower()
    }
    const first = position
    position++
    const startsWithNumber = tokens[position]?.kind === 'number'
    const operand = parseUnary()
    const range = rangeFrom(first)
    // Only a plain number becomes negative. Brackets and a second minus are operations,
    // and the backend does all of those.
    if (startsWithNumber && operand.kind === 'number') {
      return { kind: 'number', value: -operand.value, range }
    }
    return {
      kind: 'binary',
      operation: 'subtract',
      left: { kind: 'number', value: 0, range },
      right: operand,
      range,
    }
  }

  function parsePower(): Expression {
    const first = position
    const left = parsePercentage()
    if (tokens[position]?.text !== '^') {
      return left
    }
    position++
    // Not parsePower: an exponent may be negative. It gets back here, which makes ^ go right to left.
    const right = parseUnary()
    return { kind: 'binary', operation: 'power', left, right, range: rangeFrom(first) }
  }

  function parsePercentage(): Expression {
    const first = position
    let operand = parsePrimary()
    while (tokens[position]?.text === '%') {
      position++
      operand = { kind: 'unary', operation: 'percentage', operand, range: rangeFrom(first) }
    }
    return operand
  }

  function parsePrimary(): Expression {
    const first = position
    const token = tokens[position]
    if (token === undefined) {
      throw new ExpressionError(`Add a number after "${tokens[position - 1].text}"`, atEnd)
    }
    position++
    if (token.kind === 'number') {
      return { kind: 'number', value: token.value, range: rangeFrom(first) }
    }
    if (token.text === '(') {
      const inner = parseRestOfBrackets()
      return { ...inner, range: rangeFrom(first) }
    }
    if (token.text === '√') {
      if (tokens[position]?.text !== '(') {
        throw new ExpressionError('Add "(" after "√"', cursorAt(token.start + 1))
      }
      position++
      const operand = parseRestOfBrackets()
      return { kind: 'unary', operation: 'sqrt', operand, range: rangeFrom(first) }
    }
    throw missingNumber(tokens[position - 2], token)
  }

  /** Reads what comes after an opening bracket, up to and including the closing one. */
  function parseRestOfBrackets(): Expression {
    const inner = parseSum()
    if (tokens[position] === undefined) {
      throw new ExpressionError('Add ")" at the end', atEnd)
    }
    if (tokens[position].text !== ')') {
      throw missingOperator()
    }
    position++
    return inner
  }

  function missingOperator(): ExpressionError {
    const { text, start } = tokens[position]
    return new ExpressionError(`Add an operator before "${text}"`, cursorAt(start))
  }

  const expression = parseSum()
  if (tokens[position]?.text === ')') {
    throw extraClosingBracket(tokens[position])
  }
  if (position < tokens.length) {
    throw missingOperator()
  }
  return expression
}

/** Adds the closing brackets that are missing at the end, if a value comes before them and they fit. */
export function closeBrackets(text: string): string {
  const missing = text.split('(').length - text.split(')').length
  if (missing <= 0 || !/[\d.)%]\s*$/.test(text)) {
    return text
  }
  const closed = text.trimEnd() + ')'.repeat(missing)
  return lengthWithoutSpaces(closed) > MAX_LENGTH ? text : closed
}

/** Where the last few characters start, without counting spaces. */
function startOfLast(count: number, text: string): number {
  let start = text.length
  for (let left = count; left > 0; left -= lengthWithoutSpaces(text[start])) {
    start--
  }
  return start
}

function missingNumber(before: Token | undefined, token: Token): ExpressionError {
  if (before === undefined) {
    return token.text === ')'
      ? extraClosingBracket(token)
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

function extraClosingBracket({ start }: Token): ExpressionError {
  return new ExpressionError('Remove ")" or add "(" before it', cursorAt(start))
}

/**
 * Turns 10% into 10, and −10% into −10. Gives undefined for anything else, such as 2 × 10%.
 * Only for one side of a sum that ends in %, so a subtraction here is always a minus sign.
 */
function withoutPercent(expression: Expression): Expression | undefined {
  if (expression.kind === 'unary') {
    return expression.operand
  }
  if (expression.kind === 'binary' && expression.operation === 'subtract') {
    const right = withoutPercent(expression.right)
    return right && { ...expression, right }
  }
  return undefined
}
