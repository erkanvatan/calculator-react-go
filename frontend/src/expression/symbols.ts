/** Swaps typed and pasted symbols for the ones on the keys. */
export function toKeySymbols(text: string): string {
  return text
    .replace(/sqrt/gi, '√')
    .replace(/[*x]/gi, '×')
    .replaceAll('/', '÷')
    .replace(/[-–]/g, '−')
}
