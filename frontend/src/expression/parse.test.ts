import { describe, expect, test } from 'vitest'
import { closeBrackets, parse as parseSymbols, type BinaryOperation, type Expression, type UnaryOperation } from './parse.ts'
import { toKeySymbols } from './symbols.ts'

/** What parse gives, without the ranges. Those have their own tests. */
type Tree = { kind: Expression['kind'] }

const num = (value: number) => ({ kind: 'number' as const, value })

const unary = (operation: UnaryOperation) => (operand: Tree) => ({
  kind: 'unary' as const,
  operation,
  operand,
})

const binary = (operation: BinaryOperation) => (left: Tree, right: Tree) => ({
  kind: 'binary' as const,
  operation,
  left,
  right,
})

const percentChange = (operation: BinaryOperation) => (left: Tree, right: Tree) => ({
  kind: 'percentChange' as const,
  operation,
  left,
  right,
})

/** Lets the tests use what people type. */
const parse = (typed: string) => parseSymbols(toKeySymbols(typed))

const add = binary('add')
const subtract = binary('subtract')
const multiply = binary('multiply')
const divide = binary('divide')
const power = binary('power')
const sqrt = unary('sqrt')
const percentage = unary('percentage')
const addPercent = percentChange('add')
const subtractPercent = percentChange('subtract')

describe('parse', () => {
  test.each<[string, Tree]>([
    // Numbers
    ['42', num(42)],
    ['.5', num(0.5)],
    ['(7)', num(7)],

    // Operations
    ['2 + 3', add(num(2), num(3))],
    ['2 - 3', subtract(num(2), num(3))],
    ['2 − 3', subtract(num(2), num(3))],
    ['2 * 3', multiply(num(2), num(3))],
    ['2 x 3', multiply(num(2), num(3))],
    ['2 × 3', multiply(num(2), num(3))],
    ['2 / 3', divide(num(2), num(3))],
    ['2 ÷ 3', divide(num(2), num(3))],
    ['  2+3  ', add(num(2), num(3))],
    ['2 ^ 3', power(num(2), num(3))],
    ['50%', percentage(num(50))],
    ['sqrt(9)', sqrt(num(9))],
    ['sqrt ( 9 )', sqrt(num(9))],
    ['√(9)', sqrt(num(9))],
    ['SQRT(9)', sqrt(num(9))],
    ['sQrT(9)', sqrt(num(9))],

    // Order
    ['2 + 3 * 4', add(num(2), multiply(num(3), num(4)))],
    ['2 * 3 + 4', add(multiply(num(2), num(3)), num(4))],
    ['8 - 3 - 2', subtract(subtract(num(8), num(3)), num(2))],
    ['8 / 4 * 2', multiply(divide(num(8), num(4)), num(2))],
    ['(2 + 3) * 4', multiply(add(num(2), num(3)), num(4))],
    ['8 - (3 - 2)', subtract(num(8), subtract(num(3), num(2)))],
    ['((2 + 3)) * (4 - 1)', multiply(add(num(2), num(3)), subtract(num(4), num(1)))],
    ['2 * 3 ^ 4', multiply(num(2), power(num(3), num(4)))],
    ['2 ^ 3 ^ 2', power(num(2), power(num(3), num(2)))],
    ['(2 ^ 3) ^ 2', power(power(num(2), num(3)), num(2))],
    ['4 ^ 50%', power(num(4), percentage(num(50)))],
    ['50% ^ 2', power(percentage(num(50)), num(2))],
    ['50%%', percentage(percentage(num(50)))],
    ['(2 + 3)%', percentage(add(num(2), num(3)))],
    ['sqrt(9 + 7) * 2', multiply(sqrt(add(num(9), num(7))), num(2))],
    ['sqrt(9) ^ 2', power(sqrt(num(9)), num(2))],
    ['sqrt(9)%', percentage(sqrt(num(9)))],
    ['sqrt(sqrt(16))', sqrt(sqrt(num(16)))],

    // A percent after + or - is a percent of what comes before
    ['200 + 10%', addPercent(num(200), num(10))],
    ['200 - 10%', subtractPercent(num(200), num(10))],
    ['100 + 20 + 10%', addPercent(add(num(100), num(20)), num(10))],
    ['100 + 10% + 10%', addPercent(addPercent(num(100), num(10)), num(10))],
    ['2 * 3 + 10%', addPercent(multiply(num(2), num(3)), num(10))],
    ['-200 + 10%', addPercent(num(-200), num(10))],
    ['200 + (2 + 3)%', addPercent(num(200), add(num(2), num(3)))],
    ['200 + 50%%', addPercent(num(200), percentage(num(50)))],
    ['200 + -10%', addPercent(num(200), subtract(num(0), num(10)))],
    ['(200 + 10%) * 2', multiply(addPercent(num(200), num(10)), num(2))],

    // Anywhere else it divides by 100
    ['10% + 200', add(percentage(num(10)), num(200))],
    ['200 * 10%', multiply(num(200), percentage(num(10)))],
    ['200 + 2 * 10%', add(num(200), multiply(num(2), percentage(num(10))))],
    ['200 + 10% * 2', add(num(200), multiply(percentage(num(10)), num(2)))],
    ['200 + 4 ^ 50%', add(num(200), power(num(4), percentage(num(50))))],
    ['200 + (10%)', add(num(200), percentage(num(10)))],

    // Minus before a plain number
    ['-2', num(-2)],
    ['−2', num(-2)],
    ['-2 + 3', add(num(-2), num(3))],
    ['2 - -3', subtract(num(2), num(-3))],
    ['2 * -3', multiply(num(2), num(-3))],
    ['2 ^ -1', power(num(2), num(-1))],
    ['sqrt(-1)', sqrt(num(-1))],

    // Minus before anything else
    ['-(2)', subtract(num(0), num(2))],
    ['-(2 + 3)', subtract(num(0), add(num(2), num(3)))],
    ['--2', subtract(num(0), num(-2))],
    ['-(2) * 3', multiply(subtract(num(0), num(2)), num(3))],
    ['-2 ^ 2', subtract(num(0), power(num(2), num(2)))],
    ['(-2) ^ 2', power(num(-2), num(2))],
    ['2 ^ -3 ^ 2', power(num(2), subtract(num(0), power(num(3), num(2))))],
    ['-50%', subtract(num(0), percentage(num(50)))],
    ['-sqrt(9)', subtract(num(0), sqrt(num(9)))],
  ])('parses %s', (text, want) => {
    expect(parse(text)).toMatchObject(want)
  })

  test.each([
    ['', 'Enter an expression'],
    ['   ', 'Enter an expression'],
    ['2 $ 3', 'Remove "$"'],
    ['1.2.3', 'Leave only one dot in "1.2.3"'],
    ['2 +', 'Add a number after "+"'],
    ['-', 'Add a number after "−"'],
    ['(', 'Add a number after "("'],
    ['(2 +', 'Add a number after "+"'],
    ['(2 + 3', 'Add ")" at the end'],
    ['((2)', 'Add ")" at the end'],
    ['2 + 3)', 'Remove ")" or add "(" before it'],
    ['2(3)', 'Add an operator before "("'],
    ['(2)(3)', 'Add an operator before "("'],
    ['2 3', 'Add an operator before "3"'],
    ['(2 3)', 'Add an operator before "3"'],
    ['2 * / 3', 'Add a number between "×" and "÷"'],
    ['(2 + )', 'Add a number between "+" and ")"'],
    ['()', 'Add a number inside the brackets'],
    [')', 'Remove ")" or add "(" before it'],
    ['+5', 'Add a number before "+"'],
    ['2 ^', 'Add a number after "^"'],
    ['^ 2', 'Add a number before "^"'],
    ['2 ^ * 3', 'Add a number between "^" and "×"'],
    ['%', 'Add a number before "%"'],
    ['2 + %', 'Add a number between "+" and "%"'],
    ['5 % 3', 'Add an operator before "3"'],
    ['sqrt', 'Add "(" after "√"'],
    ['sqrt 9', 'Add "(" after "√"'],
    ['sqrt()', 'Add a number inside the brackets'],
    ['sqrt(9', 'Add ")" at the end'],
    ['sqrt(9 9)', 'Add an operator before "9"'],
    ['2sqrt(9)', 'Add an operator before "√"'],
  ])('rejects "%s"', (text, message) => {
    expect(() => parse(text)).toThrow(
      expect.objectContaining({ name: 'ExpressionError', message }),
    )
  })

  test.each([
    ['2 $ 3', { start: 2, end: 3 }],
    // Something is missing here. A range with text in it would make typing replace that text.
    ['2++3', { start: 2, end: 2 }],
    ['1 + ()', { start: 5, end: 5 }],
    ['2+3)', { start: 3, end: 3 }],
    [')', { start: 0, end: 0 }],
    ['2(3)', { start: 1, end: 1 }],
    ['2 +', { start: 3, end: 3 }],
    ['(2', { start: 2, end: 2 }],
    ['1+√ 9', { start: 3, end: 3 }],
  ])('says where the problem in %s is', (text, range) => {
    expect(() => parse(text)).toThrow(expect.objectContaining({ range }))
  })

  test('accepts 100 characters and rejects 101', () => {
    expect(parse('1'.repeat(100))).toMatchObject(num(Number('1'.repeat(100))))
    expect(() => parse('1'.repeat(101))).toThrow('Remove 1 character (100 at most)')
  })

  test('does not count spaces', () => {
    const longest = `${'1 + '.repeat(49)}11`
    expect(() => parse(longest)).not.toThrow()

    expect(() => parse(`${longest} + 2`)).toThrow(
      expect.objectContaining({
        message: 'Remove 2 characters (100 at most)',
        range: { start: longest.length + 1, end: longest.length + 4 },
      }),
    )
  })

  test('says how much is too much, and where it starts', () => {
    expect(() => parse('1'.repeat(111))).toThrow(
      expect.objectContaining({
        message: 'Remove 11 characters (100 at most)',
        range: { start: 100, end: 111 },
      }),
    )
  })

  test('counts √ as one character', () => {
    expect(() => parse(`${'1+'.repeat(48)}sqrt(9)`)).not.toThrow()
  })

  test.each([
    ['(3 − 3) + 1', '(3 − 3)'],
    ['2 ÷ 0 + 1', '2 ÷ 0'],
    ['√(9) + 1', '√(9)'],
    ['2 × 3 ^ 4 + 1', '2 × 3 ^ 4'],
    ['5 + 50% + 1', '5 + 50%'],
    ['−2 + 1', '−2'],
    ['−(2) + 1', '−(2)'],
  ])('knows where the first part of %s is', (text, want) => {
    const tree = parse(text)

    expect(tree.range).toEqual({ start: 0, end: text.length })
    const { start, end } = (tree as Extract<Expression, { kind: 'binary' }>).left.range
    expect(text.slice(start, end)).toBe(want)
  })
})

test.each([
  ['√(9', '√(9)'],
  ['2 × ((2 + 3) ', '2 × ((2 + 3))'],
  ['(2) + 3 ', '(2) + 3 '],
  // Something else is missing first.
  ['(2 + ', '(2 + '],
  ['√(', '√('],
  // One more bracket would make it too long to submit again.
  [`(${'1'.repeat(99)}`, `(${'1'.repeat(99)}`],
])('closes the brackets in "%s"', (text, want) => {
  expect(closeBrackets(text)).toBe(want)
})
