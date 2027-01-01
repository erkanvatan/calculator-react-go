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

  test.each(['+', '−', '×', '÷', '^', '%', '(', ')', 'sqrt'])('accepts %s', (text) => {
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

  test.each([
    ['2 $ 3', 'Unexpected character "$"'],
    ['1e5', 'Unexpected character "e"'],
    ['sqr(4)', 'Unexpected character "s"'],
    ['1,000', 'Leave out the commas'],
    ['2 + 😀', 'Unexpected character "😀"'],
    ['1.2.3', '"1.2.3" is not a valid number'],
    ['1..2', '"1..2" is not a valid number'],
    ['.', '"." is not a valid number'],
  ])('rejects %s', (text, message) => {
    expect(() => tokenize(text)).toThrow(
      expect.objectContaining({ name: 'ExpressionError', message }),
    )
  })

  test.each([
    ['2 + 😀', { start: 4, end: 6 }],
    ['1 + 1.2.3', { start: 4, end: 9 }],
  ])('says where the problem in %s is', (text, range) => {
    expect(() => tokenize(text)).toThrow(expect.objectContaining({ range }))
  })
})
