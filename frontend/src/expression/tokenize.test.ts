import { describe, expect, test } from 'vitest'
import { ExpressionError } from './errors.ts'
import { tokenize } from './tokenize.ts'

describe('tokenize', () => {
  test('splits numbers and symbols and skips spaces', () => {
    expect(tokenize(' 12+ (3.5) ')).toEqual([
      { kind: 'number', text: '12', value: 12 },
      { kind: 'symbol', text: '+' },
      { kind: 'symbol', text: '(' },
      { kind: 'number', text: '3.5', value: 3.5 },
      { kind: 'symbol', text: ')' },
    ])
  })

  test('returns nothing for blank text', () => {
    expect(tokenize('  ')).toEqual([])
  })

  test.each(['+', '-', '*', '/', '×', '÷', '(', ')'])('accepts %s', (text) => {
    expect(tokenize(text)).toEqual([{ kind: 'symbol', text }])
  })

  test.each([
    ['0', 0],
    ['007', 7],
    ['0.25', 0.25],
    ['.5', 0.5],
    ['5.', 5],
  ])('reads %s as a number', (text, value) => {
    expect(tokenize(text)).toEqual([{ kind: 'number', text, value }])
  })

  test.each([
    ['2 $ 3', 'Unexpected character "$"'],
    ['1e5', 'Unexpected character "e"'],
    ['1,000', 'Unexpected character ","'],
    ['2 + 😀', 'Unexpected character "😀"'],
    ['1.2.3', '"1.2.3" is not a valid number'],
    ['1..2', '"1..2" is not a valid number'],
    ['.', '"." is not a valid number'],
  ])('rejects %s', (text, message) => {
    expect(() => tokenize(text)).toThrow(new ExpressionError(message))
  })
})
