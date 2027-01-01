/** Where the problem is, as positions in the text. An empty range means something is missing there. */
export type Range = { start: number; end: number }

/** Selects nothing, and only says where the cursor goes. */
export function cursorAt(position: number): Range {
  return { start: position, end: position }
}

/** The text is not a valid expression. The message is ready to show to the user. */
export class ExpressionError extends Error {
  override name = 'ExpressionError'
  readonly range?: Range

  constructor(message: string, range?: Range) {
    super(message)
    this.range = range
  }
}
