/** Where the problem is, as positions in the text. An empty range means something is missing there. */
export type Range = { start: number; end: number }

/** The text is not a valid expression. The message is ready to show to the user. */
export class ExpressionError extends Error {
  override name = 'ExpressionError'
  readonly range?: Range

  constructor(message: string, range?: Range) {
    super(message)
    this.range = range
  }
}
