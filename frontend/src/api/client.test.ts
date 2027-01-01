import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ApiError, callOperation, MathError } from './client.ts'

const fetchMock = vi.fn<typeof fetch>()
const neverCancel = new AbortController().signal

/** Never replies, and fails like fetch does once the signal aborts. */
const failOnAbort = (signal: AbortSignal) =>
  new Promise<Response>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason))
  })

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('callOperation', () => {
  test('posts the operands as JSON and returns the result', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 5 }))

    await expect(callOperation('add', { a: 2, b: 3 }, neverCancel)).resolves.toBe(5)

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/v1/add',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"a":2,"b":3}',
      }),
    )
  })

  // The API rejects a request with a field it does not expect.
  test('sends no "b" for an operation on one number', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 3 }))

    await expect(callOperation('sqrt', { a: 9 }, neverCancel)).resolves.toBe(3)

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/v1/sqrt',
      expect.objectContaining({ body: '{"a":9}' }),
    )
  })

  test('returns a result of 0', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 0 }))

    await expect(callOperation('subtract', { a: 2, b: 2 }, neverCancel)).resolves.toBe(0)
  })

  test("reports the backend's message", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: 'division_by_zero', message: 'Cannot divide by zero' } },
        { status: 422 },
      ),
    )

    await expect(callOperation('divide', { a: 1, b: 0 }, neverCancel)).rejects.toThrow(
      new MathError('Cannot divide by zero'),
    )
  })

  test('reports a server that is down', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(callOperation('add', { a: 2, b: 3 }, neverCancel)).rejects.toThrow(
      new ApiError('Cannot reach the server. Check your connection and try again.'),
    )
  })

  test.each([
    ['HTML with status 200', new Response('<html></html>')],
    ['HTML with status 502', new Response('<html></html>', { status: 502 })],
    ['an empty body', new Response(null, { status: 500 })],
    ['null', Response.json(null)],
    ['no result', Response.json({})],
    ['a result that is not a number', Response.json({ result: '5' })],
    ['a result with an error status', Response.json({ result: 5 }, { status: 500 })],
    ['an error with no message', Response.json({ error: null }, { status: 500 })],
  ])('rejects %s', async (_, response) => {
    fetchMock.mockResolvedValue(response)

    await expect(callOperation('add', { a: 2, b: 3 }, neverCancel)).rejects.toThrow(
      new ApiError('The server sent an unexpected reply. Try again.'),
    )
  })

  test('stops waiting once cancelled, and does not blame the server', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementation((_, init) => failOnAbort(init!.signal!))

    const answer = callOperation('add', { a: 2, b: 3 }, controller.signal)
    controller.abort()

    await expect(answer).rejects.toHaveProperty('name', 'AbortError')
  })

  describe('timeout', () => {
    // Fake timers do not reach AbortSignal.timeout, so the test holds the signal itself.
    const timeOutWhen = async (reply: (signal: AbortSignal) => Promise<Response>) => {
      const controller = new AbortController()
      const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
      fetchMock.mockImplementation((_, init) => reply(init!.signal!))

      const answer = callOperation('add', { a: 2, b: 3 }, neverCancel)
      controller.abort(new DOMException('Timed out', 'TimeoutError'))

      await expect(answer).rejects.toThrow(
        new ApiError('The server took too long to respond. Try again.'),
      )
      expect(timeout).toHaveBeenCalledExactlyOnceWith(5000)
    }

    test('stops waiting for a reply after 5 seconds', () =>
      timeOutWhen(failOnAbort))

    test('stops waiting for the rest of a reply', () =>
      timeOutWhen(async (signal) => {
        const body = new ReadableStream({
          start(stream) {
            signal.addEventListener('abort', () => stream.error(signal.reason))
          },
        })
        return new Response(body)
      }))
  })
})
