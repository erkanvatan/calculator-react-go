import type { Operation } from '../expression/parse.ts'

const TIMEOUT_MS = 5000

/** The API gave no answer. The message is ready to show to the user. */
export class ApiError extends Error {
  override name = 'ApiError'
}

/** Nothing here is certain: a proxy or another server may have sent the reply. */
type Reply = { result?: unknown; error?: { message?: unknown } | null } | null

/** Asks the backend for one operation. Throws an ApiError if it gives no result. */
export async function callOperation(operation: Operation, a: number, b: number): Promise<number> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let ok: boolean
  let reply: Reply
  try {
    const response = await fetch(`/api/v1/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ a, b }),
      signal,
    })
    ok = response.ok
    reply = await response.json()
  } catch (error) {
    // Ask the signal, not the error: browsers disagree on the error for a timeout
    // while the body is still arriving.
    if (signal.aborted) {
      throw new ApiError('The server took too long to respond', { cause: error })
    }
    if (error instanceof SyntaxError) {
      throw unexpectedReply(error)
    }
    throw new ApiError('Cannot reach the server', { cause: error })
  }

  if (ok && typeof reply?.result === 'number') {
    return reply.result
  }
  if (!ok && typeof reply?.error?.message === 'string') {
    throw new ApiError(reply.error.message)
  }
  throw unexpectedReply(reply)
}

function unexpectedReply(cause: unknown): ApiError {
  return new ApiError('The server sent an unexpected reply', { cause })
}
