import { describe, expect, test } from 'vitest'
import { tokenize } from './tokenize.ts'

describe('tokenize', () => {
  test('splits numbers and symbols and skips spaces', () => {
    expect(tokenize(' 12+ (3.5) ')).toEqual([
      { kind: 'number', text: '12', start: 1, value: 12 },
      { kind: 'symbol', text: '+', start: 3 },
      { kind: 'symbol', text: '(', start: 5 },
      { kind: 'number', text: '3.5', start: 6, value: 3.5 },
      { kind: 'symbol', text: ')', start: 9 },
    ])
  })

  test('returns nothing for blank text', () => {
    expect(tokenize('  ')).toEqual([])
  })

  test.each(['+', '−', '×', '÷', '^', '%', '(', ')', '√'])('accepts %s', (text) => {
    expect(tokenize(text)).toEqual([{ kind: 'symbol', text, start: 0 }])
  })

  test.each([
    ['0', 0],
    ['007', 7],
    ['0.25', 0.25],
    ['.5', 0.5],
    ['5.', 5],
  ])('reads %s as a number', (text, value) => {
    expect(tokenize(text)).toEqual([{ kind: 'number', text, start: 0, value }])
  })

  // Not a number with gaps, so the parser says that an operator is missing.
  test.each(['1 2', '2.100 200', '1 2345'])('reads %s as two numbers', (text) => {
    expect(tokenize(text)).toHaveLength(2)
  })

  test.each([
    ['2 $ 3', 'Remove "$"'],
    ['1e5', 'Remove "e"'],
    ['sqr(4)', 'Remove "sqr"'],
    ['3 apples', 'Remove "apples"'],
    ['2 + abcdefghijklmnopqrstuv', 'Remove "abcdefghijklmnopqrst…"'],
    ['12 345', 'Remove the space in "12 345", or add an operator'],
    ['3749 526', 'Remove the space in "3749 526", or add an operator'],
    ['3 749 526.31', 'Remove the spaces in "3 749 526.31", or add operators'],
    ['1,234,567.50', 'Remove the commas in "1,234,567.50"'],
    ['12,34,567', 'Remove the commas in "12,34,567"'],
    ['1,5', 'Use a dot for decimals, and no commas in thousands'],
    ['1,000', 'Use a dot for decimals, and no commas in thousands'],
    ['2 + 😀', 'Remove "😀"'],
    ['1.2.3', 'Leave only one dot in "1.2.3"'],
    ['1..2', 'Leave only one dot in "1..2"'],
    ['.', 'Add a digit to "."'],
  ])('rejects %s', (text, message) => {
    expect(() => tokenize(text)).toThrow(
      expect.objectContaining({ name: 'ExpressionError', message }),
    )
  })

  test.each([
    ['2 + 😀', { start: 4, end: 6 }],
    ['1 + 1.2.3', { start: 4, end: 9 }],
    ['3 apples', { start: 2, end: 8 }],
    // Only the first gap or comma, so that the next key does not replace the whole number.
    ['1 + 3 749 526', { start: 5, end: 6 }],
    ['1 + 1,234,567', { start: 5, end: 6 }],
    ['1 + 1,5', { start: 5, end: 6 }],
  ])('says where the problem in %s is', (text, range) => {
    expect(() => tokenize(text)).toThrow(expect.objectContaining({ range }))
  })
})
