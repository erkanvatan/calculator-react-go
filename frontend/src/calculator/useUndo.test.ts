import { expect, test } from 'vitest'
import { endOfChange } from './useUndo.ts'

test.each([
  ['2+3', '2+', 2],
  ['', '2+3', 3],
  ['12+34', '1234', 2],
  ['1234', '12+34', 3],
  ['5÷2+1', '5÷(3−3)+1', 7],
  // The same digit twice does not tell which one changed. People type at the end.
  ['100', '10', 2],
  ['10', '100', 3],
  ['55', '5', 1],
])('from "%s" to "%s" the cursor goes to %i', (from, to, want) => {
  expect(endOfChange(from, to)).toBe(want)
})
