import type { Range } from '../expression/errors.ts'
import type { BinaryOperation, UnaryOperation } from '../expression/parse.ts'

const TIMEOUT_MS = 5000

/** The API gave no answer. The message is ready to show to the user. */
export class ApiError extends Error {
  override name = 'ApiError'
}

/** The API works, but these numbers have no answer. */
export class MathError extends ApiError {
  override name = 'MathError'
  /** The part of the expression to fix. The client only sees numbers, so its caller fills this in. */
  range?: Range
}

/** What the API sends when the request is fine and the math is not. */
const UNPROCESSABLE = 422

/** Nothing here is certain: a proxy or another server may have sent the reply. */
type Reply = { result?: unknown; error?: { message?: unknown } | null } | null

/** Asks the backend for one operation. Throws an ApiError if it gives no result. */
export async function callOperation(
  operation: BinaryOperation | UnaryOperation,
  operands: { a: number; b?: number },
  cancel: AbortSignal,
): Promise<number> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  let reply: Reply
  try {
    response = await fetch(`/api/v1/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operands),
      signal: AbortSignal.any([cancel, timeout]),
    })
    reply = await response.json()
  } catch (error) {
    cancel.throwIfAborted()
    // Ask the signal, not the error: browsers disagree on the error for a timeout
    // while the body is still arriving.
    if (timeout.aborted) {
      throw new ApiError('The server took too long to respond. Try again.', { cause: error })
    }
    if (error instanceof SyntaxError) {
      throw unexpectedReply(error)
    }
    throw new ApiError('Cannot reach the server. Check your connection and try again.', {
      cause: error,
    })
  }

  if (response.ok && typeof reply?.result === 'number') {
    return reply.result
  }
  if (!response.ok && typeof reply?.error?.message === 'string') {
    const { message } = reply.error
    throw response.status === UNPROCESSABLE ? new MathError(message) : new ApiError(message)
  }
  throw unexpectedReply(reply)
}

function unexpectedReply(cause: unknown): ApiError {
  return new ApiError('The server sent an unexpected reply. Try again.', { cause })
}
