import { callOperation, MathError } from '../api/client.ts'
import type { BinaryOperation, Expression, UnaryOperation } from '../expression/parse.ts'

/** Gets the answer from the backend, one call at a time. Rejects with the first ApiError, or once cancelled. */
export async function evaluate(expression: Expression, cancel: AbortSignal): Promise<number> {
  /** On a math error, points at the number after the operator: the 0 in 1 ÷ 0. */
  async function call(
    operation: BinaryOperation | UnaryOperation,
    operands: { a: number; b?: number },
    { range }: Expression,
  ): Promise<number> {
    try {
      return await callOperation(operation, operands, cancel)
    } catch (error) {
      if (error instanceof MathError) {
        error.range = range
      }
      throw error
    }
  }

  if (expression.kind === 'number') {
    return expression.value
  }
  if (expression.kind === 'unary') {
    const a = await evaluate(expression.operand, cancel)
    return call(expression.operation, { a }, expression.operand)
  }
  const { operation, left, right } = expression
  // Not Promise.all: the left side must finish first, and an error there must stop the right.
  const a = await evaluate(left, cancel)
  const b = await evaluate(right, cancel)
  if (expression.kind === 'binary') {
    return call(operation, { a, b }, right)
  }
  // Multiplies before it divides by 100, so whole numbers stay exact: 100 × 0.57 is not quite 57.
  const product = await call('multiply', { a, b }, right)
  const change = await call('percentage', { a: product }, right)
  return call(operation, { a, b: change }, right)
}
