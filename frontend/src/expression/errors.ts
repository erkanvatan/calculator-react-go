/** The text is not a valid expression. The message is ready to show to the user. */
export class ExpressionError extends Error {
  override name = 'ExpressionError'
}
