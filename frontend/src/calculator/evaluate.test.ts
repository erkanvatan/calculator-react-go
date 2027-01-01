import { afterEach, describe, expect, test, vi } from 'vitest'
import { ApiError } from '../api/client.ts'
import { parse } from '../expression/parse.ts'
import { evaluate } from './evaluate.ts'

/** Fakes a backend that gives these replies in order. Returns the list of calls it gets. */
function fakeBackend(...replies: Response[]) {
  const calls: [string, unknown][] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push([url, JSON.parse(init.body as string)])
    return replies.shift()
  })
  return calls
}

const neverCancel = new AbortController().signal

const result = (value: number) => Response.json({ result: value })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('evaluate', () => {
  test('multiplies before it adds', async () => {
    const calls = fakeBackend(result(12), result(14))

    await expect(evaluate(parse('2 + 3 * 4'), neverCancel)).resolves.toBe(14)

    expect(calls).toEqual([
      ['/api/v1/multiply', { a: 3, b: 4 }],
      ['/api/v1/add', { a: 2, b: 12 }],
    ])
  })

  test('works from left to right', async () => {
    const calls = fakeBackend(result(5), result(3))

    await expect(evaluate(parse('8 - 3 - 2'), neverCancel)).resolves.toBe(3)

    expect(calls).toEqual([
      ['/api/v1/subtract', { a: 8, b: 3 }],
      ['/api/v1/subtract', { a: 5, b: 2 }],
    ])
  })

  test.each<[string, number, [string, unknown, number][]]>([
    ['-2 ^ 2', -4, [['power', { a: 2, b: 2 }, 4], ['subtract', { a: 0, b: 4 }, -4]]],
    ['2 ^ 3 ^ 2', 512, [['power', { a: 3, b: 2 }, 9], ['power', { a: 2, b: 9 }, 512]]],
    ['2 ^ -1', 0.5, [['power', { a: 2, b: -1 }, 0.5]]],
    ['200 + 10%', 200.1, [['percentage', { a: 10 }, 0.1], ['add', { a: 200, b: 0.1 }, 200.1]]],
    ['-50%', -0.5, [['percentage', { a: 50 }, 0.5], ['subtract', { a: 0, b: 0.5 }, -0.5]]],
    ['sqrt(sqrt(16))', 2, [['sqrt', { a: 16 }, 4], ['sqrt', { a: 4 }, 2]]],
  ])('solves %s', async (text, want, steps) => {
    const calls = fakeBackend(...steps.map(([, , reply]) => result(reply)))

    await expect(evaluate(parse(text), neverCancel)).resolves.toBe(want)

    expect(calls).toEqual(steps.map(([name, body]) => [`/api/v1/${name}`, body]))
  })

  test('calls the left side before the right', async () => {
    const calls = fakeBackend(result(3), result(7), result(21))

    await expect(evaluate(parse('(1 + 2) * (3 + 4)'), neverCancel)).resolves.toBe(21)

    expect(calls).toEqual([
      ['/api/v1/add', { a: 1, b: 2 }],
      ['/api/v1/add', { a: 3, b: 4 }],
      ['/api/v1/multiply', { a: 3, b: 7 }],
    ])
  })

  test('subtracts from 0 for a minus before brackets', async () => {
    const calls = fakeBackend(result(-2))

    await expect(evaluate(parse('-(2)'), neverCancel)).resolves.toBe(-2)

    expect(calls).toEqual([['/api/v1/subtract', { a: 0, b: 2 }]])
  })

  test.each([
    ['42', 42],
    ['-2', -2],
    ['(7)', 7],
  ])('makes no calls for %s', async (text, want) => {
    const calls = fakeBackend()

    await expect(evaluate(parse(text), neverCancel)).resolves.toBe(want)

    expect(calls).toEqual([])
  })

  // This also fails if both sides run at once, because the right side would be called too.
  test('stops at the first error', async () => {
    const calls = fakeBackend(
      Response.json(
        { error: { code: 'division_by_zero', message: 'Cannot divide by zero' } },
        { status: 422 },
      ),
    )

    await expect(evaluate(parse('1 / 0 + 2 * 3'), neverCancel)).rejects.toThrow(
      new ApiError('Cannot divide by zero'),
    )

    expect(calls).toEqual([['/api/v1/divide', { a: 1, b: 0 }]])
  })
})
