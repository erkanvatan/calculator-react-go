const SIGNIFICANT_DIGITS = 12

/** Rounds for display only, so that 0.1 + 0.2 shows as 0.3. */
export function formatResult(value: number): string {
  // Number() drops the zeros that toPrecision adds, and String() turns -0 into 0.
  return String(Number(value.toPrecision(SIGNIFICANT_DIGITS)))
}
