/** Swaps typed and pasted symbols for the ones on the keys. */
export function toKeySymbols(text: string): string {
  return text
    .replace(/sqrt/gi, '√')
    .replace(/[*x]/gi, '×')
    .replaceAll('/', '÷')
    .replace(/[-–]/g, '−')
}

/** The app adds most spaces itself, so they do not count. */
export function lengthWithoutSpaces(text: string): number {
  return text.replace(/\s/g, '').length
}
