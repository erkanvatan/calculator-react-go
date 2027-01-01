/** Swaps typed and pasted symbols for the ones on the keys. Never changes the length, so positions stay right. */
export function toKeySymbols(text: string): string {
  return text
    .replace(/[*xX]/g, '×')
    .replaceAll('/', '÷')
    .replace(/[-–]/g, '−')
}
