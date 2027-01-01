const SIGNIFICANT_DIGITS = 12

/** The answer as other programs can read it, because they do not know a − in a number. */
export function toPlainText(value: number): string {
  return formatResult(value).text.replaceAll('−', '-')
}

/**
 * Rounds for display only, so that 0.1 × 3 shows as 0.3.
 *
 * Whole digits are never rounded away: 1111111101108 must not turn into 1111111101110.
 * Past the point where a float64 is exact, a power of ten shows that the answer is rounded.
 */
export function formatResult(value: number): { text: string; isRounded: boolean } {
  const size = Math.abs(value)
  const wholeDigits = String(Math.trunc(size)).length
  const isExact = size <= Number.MAX_SAFE_INTEGER
  const digits = isExact ? Math.max(SIGNIFICANT_DIGITS, wholeDigits) : SIGNIFICANT_DIGITS
  // Number() drops the zeros that toPrecision adds, and String() turns -0 into 0.
  const rounded = Number(value.toPrecision(digits))
  const text = isExact ? String(rounded) : rounded.toExponential()
  return {
    text: text.replace(/e\+?/, ' × 10^').replaceAll('-', '−'),
    // Three more digits see past the noise of a float64: 0.1 × 3 is 0.3 and not about 0.3.
    // In a bigger number those digits are not noise but whole digits.
    isRounded: rounded !== (isExact ? Number(value.toPrecision(digits + 3)) : value),
  }
}
