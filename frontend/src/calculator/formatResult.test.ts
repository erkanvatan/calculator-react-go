import { expect, test } from 'vitest'
import { formatResult } from './formatResult.ts'

test.each<[number, string]>([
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
  expect(formatResult(value).text).toBe(want)
})

test.each([
  [1 / 3, true],
  [2 ** 0.5, true],
  [1234567890123.5, true],
  [12193209766770180, true],
  // Only the last whole digit is gone.
  [10000000000000002, true],
  [14, false],
  [0, false],
  [1e100, false],
  [Number.MAX_SAFE_INTEGER, false],
  // Only noise of a float64, not a real difference.
  [0.1 + 0.2, false],
  [100 - 100 * 0.57, false],
])('says if it rounded %s: %s', (value, want) => {
  expect(formatResult(value).isRounded).toBe(want)
})
