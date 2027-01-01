import { expect, test } from 'vitest'
import { formatResult } from './formatResult.ts'

test.each([
  [14, '14'],
  [0.1 + 0.2, '0.3'],
  [1 / 3, '0.333333333333'],
  [2 / 3, '0.666666666667'],
  [-2.5, '−2.5'],
  [-0, '0'],
  [123456789012, '123456789012'],
  // Whole digits all stay, even past 12 of them.
  [1111111101108, '1111111101108'],
  [-1234567890125, '−1234567890125'],
  [1234567890123.5, '1234567890124'],
  [Number.MAX_SAFE_INTEGER, '9007199254740991'],
  // A float64 is no longer exact here.
  [12193209766770180, '1.21932097668 × 10^16'],
  [1e100, '1 × 10^100'],
  [-1.5e-10, '−1.5 × 10^−10'],
])('formats %s as %s', (value, want) => {
  expect(formatResult(value)).toBe(want)
})
