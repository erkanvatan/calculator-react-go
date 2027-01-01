import { expect, test } from 'vitest'
import { formatResult } from './formatResult.ts'

test.each([
  [14, '14'],
  [0.1 + 0.2, '0.3'],
  [1 / 3, '0.333333333333'],
  [2 / 3, '0.666666666667'],
  [-2.5, '-2.5'],
  [-0, '0'],
  [123456789012, '123456789012'],
  [1234567890125, '1234567890130'],
  [1e100, '1e+100'],
  [1.5e-10, '1.5e-10'],
])('formats %s as %s', (value, want) => {
  expect(formatResult(value)).toBe(want)
})
