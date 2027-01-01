// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Calculator } from './Calculator.tsx'

const fetchMock = vi.fn<typeof fetch>()
let user: UserEvent

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  user = userEvent.setup()
  render(<Calculator />)
})

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Expression' })
const outcome = () => screen.getByRole('status').textContent

async function press(...names: string[]) {
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }))
  }
}

const result = (value: number) => Response.json({ result: value })

const divisionByZero = () =>
  Response.json(
    { error: { code: 'division_by_zero', message: 'Cannot divide by zero' } },
    { status: 422 },
  )

/** Leaves the next call waiting until the test sends the reply. */
function holdNextReply() {
  let send!: (reply: Response) => void
  fetchMock.mockReturnValueOnce(new Promise((resolve) => (send = resolve)))
  return send
}

describe('buttons', () => {
  test('build an expression and solve it', async () => {
    fetchMock.mockResolvedValueOnce(result(12)).mockResolvedValueOnce(result(14))

    await press('2', 'Add', '3', 'Multiply', '4', 'Equals')

    expect(input().value).toBe('2+3×4')
    await vi.waitFor(() => expect(outcome()).toBe('14'))
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/v1/multiply', '/api/v1/add'])
  })

  test('each type text that the parser reads', async () => {
    fetchMock.mockImplementation(async () => result(1))

    await press('Open bracket', '7', 'Subtract', '8', 'Close bracket', 'Divide', '9')
    await press('Multiply', 'Decimal point', '5', 'Add', '1', '6', '0', 'Equals')

    expect(input().value).toBe('(7-8)÷9×.5+160')
    await vi.waitFor(() => expect(outcome()).toBe('1'))
  })

  test('type at the cursor and leave it after the new text', async () => {
    await user.type(input(), '19')
    input().setSelectionRange(1, 1)

    await press('2', '3')

    expect(input().value).toBe('1239')
    expect(input().selectionStart).toBe(3)
  })

  test('replace selected text', async () => {
    await user.type(input(), '1234')
    input().setSelectionRange(1, 3)

    await press('Add')

    expect(input().value).toBe('1+4')
  })

  test('backspace deletes the character before the cursor', async () => {
    await user.type(input(), '123')
    input().setSelectionRange(2, 2)

    await press('Backspace')
    expect(input().value).toBe('13')

    await press('Backspace', 'Backspace')
    expect(input().value).toBe('3')
  })

  test('backspace deletes selected text', async () => {
    await user.type(input(), '1234')
    input().setSelectionRange(1, 3)

    await press('Backspace')

    expect(input().value).toBe('14')
  })

  test('clear removes the expression and the answer', async () => {
    await user.type(input(), '42{Enter}')
    await vi.waitFor(() => expect(outcome()).toBe('42'))

    await press('Clear')

    expect(input().value).toBe('')
    expect(outcome()).toBe('')
  })

  test('keep the cursor in view when the expression is too long for the input', async () => {
    // jsdom has no layout, so give it 20px per character and room for 5 of them.
    vi.spyOn(input(), 'clientWidth', 'get').mockReturnValue(100)
    vi.spyOn(input(), 'scrollWidth', 'get').mockImplementation(() => input().value.length * 20)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      measureText: (text: string) => ({ width: text.length * 20 }),
    } as CanvasRenderingContext2D)
    await user.type(input(), '1234567')

    await press('8')
    expect(input().scrollLeft).toBe(60)

    input().setSelectionRange(1, 1)
    await press('9')
    expect(input().scrollLeft).toBe(40)
  })

  test('bring the focus back to the input', async () => {
    await user.click(document.body)
    expect(document.activeElement).not.toBe(input())

    await press('2')
    await user.keyboard('3')

    expect(input().value).toBe('23')
  })

  // React only sees typing that differs from the last value it knows about.
  test.each([
    ['1', '2', '{Backspace}', '1'],
    ['12', 'Backspace', '2', '12'],
  ])('mix with the keyboard: %s, then %s, then %s', async (before, button, after, want) => {
    await user.keyboard(before)
    await press(button)
    await user.keyboard(after)
    expect(input().value).toBe(want)

    await user.keyboard('{Enter}')

    await vi.waitFor(() => expect(outcome()).toBe(want))
    expect(input().value).toBe(want)
  })
})

describe('keyboard', () => {
  test('types without a click first, and Enter submits', async () => {
    fetchMock.mockResolvedValueOnce(result(0.1 + 0.2))

    await user.keyboard('0.1 + 0.2{Enter}')

    await vi.waitFor(() => expect(outcome()).toBe('0.3'))
  })

  test('shows * and / as the symbols on the keys', async () => {
    await user.keyboard('8*6/4')

    expect(input().value).toBe('8×6÷4')
  })

  test('leaves the cursor after a symbol typed in the middle', async () => {
    await user.keyboard('1234')
    input().setSelectionRange(2, 2)

    await user.keyboard('*5')

    expect(input().value).toBe('12×534')
    expect(input().selectionStart).toBe(4)
  })

  test('shows the same symbols in pasted text', async () => {
    await user.paste('2*3/4')

    expect(input().value).toBe('2×3÷4')
  })

  test('Escape clears', async () => {
    await user.keyboard('2 +{Enter}')
    expect(outcome()).not.toBe('')

    await user.keyboard('{Escape}')

    expect(input().value).toBe('')
    expect(outcome()).toBe('')
  })
})

test('does not open the phone keyboard', () => {
  expect(input().inputMode).toBe('none')
})

test('drops the old answer when the expression changes', async () => {
  await user.keyboard('42{Enter}')
  await vi.waitFor(() => expect(outcome()).toBe('42'))

  await user.keyboard('0')

  expect(outcome()).toBe('')
})

describe('errors', () => {
  test('a syntax error makes no calls and keeps the expression', async () => {
    await user.keyboard('1 + 2 +{Enter}')

    expect(outcome()).toBe('The expression is incomplete')
    expect(input().value).toBe('1 + 2 +')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test("shows the backend's message and keeps the expression", async () => {
    fetchMock.mockResolvedValueOnce(divisionByZero())

    await user.keyboard('1 / 0{Enter}')

    await vi.waitFor(() => expect(outcome()).toBe('Cannot divide by zero'))
    expect(input().value).toBe('1 ÷ 0')
  })

  test('shows no partial answer', async () => {
    fetchMock.mockResolvedValueOnce(result(3)).mockResolvedValueOnce(divisionByZero())

    await user.keyboard('(1 + 2) / 0{Enter}')

    await vi.waitFor(() => expect(outcome()).toBe('Cannot divide by zero'))
  })

  test('says so when the server is down', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await user.keyboard('1 + 2{Enter}')

    await vi.waitFor(() => expect(outcome()).toBe('Cannot reach the server'))
  })
})

describe('while an answer is on its way', () => {
  test('ignores a second submit, edits and clearing', async () => {
    const reply = holdNextReply()
    await user.keyboard('1 + 2{Enter}')
    expect(outcome()).toBe('Calculating…')

    await user.keyboard('{Enter}9{Escape}')
    await press('Equals', '9', 'Backspace', 'Clear')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(input().value).toBe('1 + 2')
    expect(outcome()).toBe('Calculating…')

    reply(result(3))
    await vi.waitFor(() => expect(outcome()).toBe('3'))
  })

  test.each([
    ['an answer', () => result(3)],
    ['an error', divisionByZero],
  ])('unlocks after %s', async (_, response) => {
    const reply = holdNextReply()
    await user.keyboard('1 + 2{Enter}')
    reply(response())
    await vi.waitFor(() => expect(outcome()).not.toBe('Calculating…'))

    await press('9')
    await user.keyboard('0')

    expect(input().value).toBe('1 + 290')
  })
})
