import { callOperation } from '../api/client.ts'
import type { Expression } from '../expression/parse.ts'

/** Gets the answer from the backend, one call at a time. Rejects with the first ApiError, or once cancelled. */
export async function evaluate(expression: Expression, cancel: AbortSignal): Promise<number> {
  if (expression.kind === 'number') {
    return expression.value
  }
  if (expression.kind === 'unary') {
    const a = await evaluate(expression.operand, cancel)
    return callOperation(expression.operation, { a }, cancel)
  }
  // Not Promise.all: the left side must finish first, and an error there must stop the right.
  const a = await evaluate(expression.left, cancel)
  const b = await evaluate(expression.right, cancel)
  return callOperation(expression.operation, { a, b }, cancel)
}
