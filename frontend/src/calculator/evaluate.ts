import { callOperation } from '../api/client.ts'
import type { Expression } from '../expression/parse.ts'

/** Gets the answer from the backend, one call at a time. Rejects with the first ApiError, or once cancelled. */
export async function evaluate(expression: Expression, cancel: AbortSignal): Promise<number> {
  if (expression.kind === 'number') {
    return expression.value
  }
  // Not Promise.all: the left side must finish first, and an error there must stop the right.
  const left = await evaluate(expression.left, cancel)
  const right = await evaluate(expression.right, cancel)
  return callOperation(expression.operation, left, right, cancel)
}
