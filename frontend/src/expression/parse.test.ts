import { describe, expect, test } from 'vitest'
import { ExpressionError } from './errors.ts'
import { parse, type Expression, type Operation } from './parse.ts'

const num = (value: number): Expression => ({ kind: 'number', value })

const binary =
  (operation: Operation) =>
  (left: Expression, right: Expression): Expression => ({ kind: 'binary', operation, left, right })

const add = binary('add')
const subtract = binary('subtract')
const multiply = binary('multiply')
const divide = binary('divide')

describe('parse', () => {
  test.each<[string, Expression]>([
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

    // Order
    ['2 + 3 * 4', add(num(2), multiply(num(3), num(4)))],
    ['2 * 3 + 4', add(multiply(num(2), num(3)), num(4))],
    ['8 - 3 - 2', subtract(subtract(num(8), num(3)), num(2))],
    ['8 / 4 * 2', multiply(divide(num(8), num(4)), num(2))],
    ['(2 + 3) * 4', multiply(add(num(2), num(3)), num(4))],
    ['8 - (3 - 2)', subtract(num(8), subtract(num(3), num(2)))],
    ['((2 + 3)) * (4 - 1)', multiply(add(num(2), num(3)), subtract(num(4), num(1)))],

    // Minus before a plain number
    ['-2', num(-2)],
    ['−2', num(-2)],
    ['-2 + 3', add(num(-2), num(3))],
    ['2 - -3', subtract(num(2), num(-3))],
    ['2 * -3', multiply(num(2), num(-3))],

    // Minus before anything else
    ['-(2)', subtract(num(0), num(2))],
    ['-(2 + 3)', subtract(num(0), add(num(2), num(3)))],
    ['--2', subtract(num(0), num(-2))],
    ['-(2) * 3', multiply(subtract(num(0), num(2)), num(3))],
  ])('parses %s', (text, want) => {
    expect(parse(text)).toEqual(want)
  })

  test.each([
    ['', 'Enter an expression'],
    ['   ', 'Enter an expression'],
    ['2 $ 3', 'Unexpected character "$"'],
    ['1.2.3', '"1.2.3" is not a valid number'],
    ['2 +', 'Add a number after "+"'],
    ['-', 'Add a number after "−"'],
    ['(', 'Add a number after "("'],
    ['(2 + 3', 'Missing closing bracket'],
    ['((2)', 'Missing closing bracket'],
    ['2 + 3)', 'Missing opening bracket'],
    ['2(3)', 'Missing operator before "("'],
    ['(2)(3)', 'Missing operator before "("'],
    ['2 3', 'Missing operator before "3"'],
    ['(2 3)', 'Missing operator before "3"'],
    ['2 * / 3', 'Add a number between "×" and "÷"'],
    ['(2 + )', 'Add a number between "+" and ")"'],
    ['()', 'Add a number inside the brackets'],
    [')', 'Missing opening bracket'],
    ['+5', 'Add a number before "+"'],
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
  ])('says where the problem in %s is', (text, range) => {
    expect(() => parse(text)).toThrow(expect.objectContaining({ range }))
  })

  test('accepts 100 characters and rejects 101', () => {
    expect(parse('1'.padStart(100))).toEqual(num(1))
    expect(() => parse('1'.padStart(101))).toThrow(
      new ExpressionError('Expression is too long (100 characters at most)'),
    )
  })
})
