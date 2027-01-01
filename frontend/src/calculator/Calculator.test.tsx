// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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
  sessionStorage.clear()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const input = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Expression' })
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

    expect(input().value).toBe('2 + 3 × 4')
    await vi.waitFor(() => expect(outcome()).toBe('14'))
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/v1/multiply', '/api/v1/add'])
  })

  test('each type text that the parser reads', async () => {
    fetchMock.mockImplementation(async () => result(1))

    await press('Open bracket', '7', 'Subtract', '8', 'Close bracket', 'Divide', '9')
    await press('Multiply', 'Decimal point', '5', 'Add', '1', '6', '0')
    await press('Subtract', 'Square root', '4', 'Close bracket', 'Power', '2', 'Percent', 'Equals')

    expect(input().value).toBe('(7 − 8) ÷ 9 × .5 + 160 − √(4)^2%')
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

    expect(input().value).toBe('1 + 4')
  })

  test('backspace deletes the character before the cursor', async () => {
    await user.type(input(), '123')
    input().setSelectionRange(2, 2)

    await press('Backspace')
    expect(input().value).toBe('13')

    await press('Backspace', 'Backspace')
    expect(input().value).toBe('3')
  })

  test('backspace deletes a whole root, because one key added it', async () => {
    await press('2', 'Add', 'Square root', '9')

    await press('Backspace')
    expect(input().value).toBe('2 + √(')

    await press('Backspace')
    expect(input().value).toBe('2 + ')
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
    // jsdom has no layout, so give it lines of 20px with one character each, and room for 5 of them.
    vi.spyOn(input(), 'clientHeight', 'get').mockReturnValue(100)
    vi.spyOn(input(), 'scrollHeight', 'get').mockImplementation(() => input().value.length * 20)
    Range.prototype.getBoundingClientRect = function () {
      return { top: (this.startOffset - 1) * 20, bottom: this.endOffset * 20 } as DOMRect
    }
    await user.type(input(), '1234567')

    await press('8')
    expect(input().scrollTop).toBe(60)

    input().setSelectionRange(1, 1)
    await press('9')
    expect(input().scrollTop).toBe(20)
  })

  describe('backspace, when held', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    const key = () => screen.getByRole('button', { name: 'Backspace' })

    const hold = (ms: number) => {
      fireEvent.pointerDown(key(), { button: 0 })
      act(() => void vi.advanceTimersByTime(ms))
    }

    const letGo = () => {
      fireEvent.pointerUp(key())
      fireEvent.click(key(), { detail: 1 })
    }

    beforeEach(() => {
      fireEvent.change(input(), { target: { value: '123456' } })
    })

    test('repeats, and does not delete once more at the end', () => {
      hold(400 + 2 * 80)
      expect(input().value).toBe('123')

      letGo()
      act(() => void vi.advanceTimersByTime(1000))
      expect(input().value).toBe('123')
    })

    test('stops when another window takes over', () => {
      hold(400)
      fireEvent.blur(window)
      act(() => void vi.advanceTimersByTime(1000))

      expect(input().value).toBe('12345')
    })

    test('does not repeat for Ctrl and a click, which opens a menu on a Mac', () => {
      fireEvent.pointerDown(key(), { button: 0, ctrlKey: true })
      act(() => void vi.advanceTimersByTime(1000))

      expect(input().value).toBe('123456')
    })

    test('deletes one character on a short press', () => {
      hold(100)
      letGo()

      expect(input().value).toBe('12345')
    })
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

  test('shows typed operators as the symbols on the keys', async () => {
    await user.keyboard('8*6/4-3x2')

    expect(input().value).toBe('8 × 6 ÷ 4 − 3 × 2')
  })

  test('leaves the cursor after a symbol typed in the middle', async () => {
    await user.keyboard('1234')
    input().setSelectionRange(2, 2)

    await user.keyboard('*5')

    expect(input().value).toBe('12 × 534')
    expect(input().selectionStart).toBe(6)
  })

  test('shows the same symbols in pasted text', async () => {
    await user.paste('2*3/4–1')

    expect(input().value).toBe('2 × 3 ÷ 4 − 1')
  })

  test.each([
    ['5²', '5^2'],
    ['10⁻¹²', '10^−12'],
  ])('shows %s as %s', async (typed, want) => {
    await user.paste(typed)

    expect(input().value).toBe(want)
  })

  test.each(['sqrt(', 'SQRT(', 'sQrT('])('shows a typed %s as √(', async (typed) => {
    await user.keyboard(`2+${typed}9)`)

    expect(input().value).toBe('2 + √(9)')
  })

  test('shows a pasted root as √ too', async () => {
    await user.paste('Sqrt(9)+√(4)')

    expect(input().value).toBe('√(9) + √(4)')
  })

  test('types the bracket after sqrt, like the key on screen', async () => {
    await user.keyboard('2+sqrt')
    expect(input().value).toBe('2 + √(')
    expect(input().selectionStart).toBe(6)

    await user.keyboard('9')
    expect(input().value).toBe('2 + √(9')
  })

  test('skips only one typed bracket after sqrt', async () => {
    await user.keyboard('sqrt((2+3)*4)')

    expect(input().value).toBe('√((2 + 3) × 4)')
  })

  test.each([
    ['a moved cursor', () => input().setSelectionRange(0, 0), '(2 + √('],
    ['undo', () => user.keyboard('{Control>}z{/Control}'), '2 + sqr('],
  ])('does not skip a bracket after %s', async (_, action, want) => {
    await user.keyboard('2+sqrt')
    await action()

    await user.keyboard('(')

    expect(input().value).toBe(want)
  })

  test('Delete removes a minus sign after an operator', async () => {
    await user.keyboard('2*-3')
    input().setSelectionRange(4, 4)

    await user.keyboard('{Delete}')

    expect(input().value).toBe('2 × 3')
  })

  test.each([
    ['the end', 2, 5, '25'],
    ['only the operator', 2, 3, '253'],
  ])('a deleted selection takes the spaces of its operator along: %s', async (_, start, end, want) => {
    await user.keyboard('2+3')
    input().setSelectionRange(start, end)

    await user.keyboard('{Backspace}5')

    expect(input().value).toBe(want)
  })

  // The browser does this itself for a whole word, or if a script may not stop it.
  test.each([
    ['2 ', 2, '2'],
    ['2 +', 3, '2'],
  ])('leaves no space behind when the browser turns "2 + " into "%s"', async (value, cursor, want) => {
    await user.keyboard('2+')

    fireEvent.input(input(), { target: { value, selectionStart: cursor, selectionEnd: cursor } })

    expect(input().value).toBe(want)
  })

  test('a bracket after the root key is a new one', async () => {
    await press('Square root')
    await user.keyboard('(2')

    expect(input().value).toBe('√((2')
  })

  test.each([
    ['{Backspace}', 4, '23', 1],
    ['{Backspace}', 3, '23', 1],
    ['{Backspace}', 2, '+3', 0],
    ['{Delete}', 1, '23', 1],
    ['{Delete}', 2, '23', 1],
    ['{Delete}', 3, '2 + ', 4],
    ['5', 2, '25 + 3', 2],
    ['5', 3, '2 + 53', 5],
    [' ', 4, '2 + 3', 4],
  ])('%s at %i in "2 + 3" gives "%s"', async (key, cursor, want, wantCursor) => {
    await user.keyboard('2+3')
    input().setSelectionRange(cursor, cursor)

    await user.keyboard(key)

    expect(input().value).toBe(want)
    expect(input().selectionStart).toBe(wantCursor)
  })

  test('Backspace deletes a whole root, like the key on screen', async () => {
    await user.keyboard('2+sqrt({Backspace}')

    expect(input().value).toBe('2 + ')
    expect(input().selectionStart).toBe(4)
  })

  test('puts pasted lines on one line', async () => {
    await user.paste('1 +\r\n2\n')

    expect(input().value).toBe('1 + 2 ')
  })

  test('leaves the cursor after pasted lines', async () => {
    await user.keyboard('+5')
    input().setSelectionRange(0, 0)

    await user.paste('1\n  +\n  2')

    expect(input().value).toBe('1 + 2 + 5')
    expect(input().selectionStart).toBe(5)
  })

  test('leaves a Backspace that the browser insists on to the browser', async () => {
    await user.keyboard('5+sqrt(')

    input().dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward' }))

    expect(input().value).toBe('5 + √(')
  })

  test('leaves the cursor after a raised number typed in the middle', async () => {
    await user.keyboard('5+1')
    input().setSelectionRange(1, 1)

    await user.keyboard('²')

    expect(input().value).toBe('5^2 + 1')
    expect(input().selectionStart).toBe(3)
  })

  test('a key that waits for the next letter brings the focus back too', () => {
    input().blur()

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Dead', bubbles: true }))

    expect(document.activeElement).toBe(input())
  })

  test('= submits, like the key on screen', async () => {
    fetchMock.mockResolvedValueOnce(result(4))

    await user.keyboard('2+2=')

    await vi.waitFor(() => expect(outcome()).toBe('4'))
    expect(input().value).toBe('2 + 2')
  })

  test('drops the = at the end of pasted text', async () => {
    await user.paste('2+2 = ')

    expect(input().value).toBe('2 + 2 ')
  })

  test('typing works after a click elsewhere or with the focus on a key', async () => {
    await user.click(document.body)
    await user.keyboard('5+')
    screen.getByRole('button', { name: '7' }).focus()
    await user.keyboard('8')

    expect(input().value).toBe('5 + 8')
  })

  test('Space and Enter still press the key that has the focus', async () => {
    screen.getByRole('button', { name: '7' }).focus()

    await user.keyboard(' {Enter}')

    expect(input().value).toBe('77')
    expect(document.activeElement).not.toBe(input())
  })

  test('a click on empty space brings the focus back', async () => {
    input().blur()

    await user.click(screen.getByRole('status'))

    expect(document.activeElement).toBe(input())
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

test('adds the closing brackets that are missing', async () => {
  fetchMock.mockResolvedValueOnce(result(3))
  await press('Square root', '9', 'Equals')

  await vi.waitFor(() => expect(outcome()).toBe('3'))
  expect(input().value).toBe('√(9)')
  expect(input().selectionStart).toBe(4)

  await press('Undo')
  expect(input().value).toBe('√(9')
})

test('a percent in a bracket that is not closed stays apart', async () => {
  fetchMock.mockResolvedValueOnce(result(0.1)).mockResolvedValueOnce(result(200.1))

  await user.keyboard('200+(10%{Enter}')

  await vi.waitFor(() => expect(outcome()).toBe('200.1'))
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/v1/percentage', '/api/v1/add'])
})

test('a math error selects the added bracket too', async () => {
  fetchMock.mockResolvedValueOnce(result(0)).mockResolvedValueOnce(divisionByZero())
  await user.keyboard('1/(2-2{Enter}')
  await vi.waitFor(() => expect(outcome()).toBe('Cannot divide by zero'))

  await user.keyboard('4')

  expect(input().value).toBe('1 ÷ 4')
})

test('= on screen submits with the cursor in the middle, and again after an answer', async () => {
  fetchMock.mockImplementation(async () => result(15))
  await user.keyboard('12+3')
  input().setSelectionRange(1, 1)

  await press('Equals')
  await vi.waitFor(() => expect(outcome()).toBe('15'))
  await press('Equals')

  await vi.waitFor(() => expect(outcome()).toBe('15'))
  expect(input().value).toBe('12 + 3')
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test.each(['{Delete}', '{Home}{Backspace}'])('%s with nothing to delete keeps the answer', async (keys) => {
  await user.keyboard('42{Enter}')
  await vi.waitFor(() => expect(outcome()).toBe('42'))

  await user.keyboard(keys)

  expect(outcome()).toBe('42')
})

test('drops the old answer when the expression changes', async () => {
  await user.keyboard('42{Enter}')
  await vi.waitFor(() => expect(outcome()).toBe('42'))

  await user.keyboard('0')

  expect(outcome()).toBe('')
})

describe('typing after an answer', () => {
  const solve = async (text: string, answer: number) => {
    fetchMock.mockResolvedValueOnce(result(answer))
    await user.keyboard(`${text}{Enter}`)
    await vi.waitFor(() => expect(outcome()).not.toMatch(/^(Calculating.*)?$/))
  }

  test.each([
    ['an operator carries on from it', '2+3', 5, '*4', '5 × 4'],
    ['so does an operator after a space', '2+3', 5, ' * 4', '5 × 4'],
    ['a negative answer works too', '2-5', -3, '+1', '−3 + 1'],
    ['a number starts again', '2+3', 5, '7+1', '7 + 1'],
    ['so does a number after a space', '2+3', 5, ' 7', '7'],
    ['a bracket starts again', '2+3', 5, '(1', '(1'],
    ['a typed root starts again', '2+3', 5, 'sqrt(9', '√(9'],
    ['so does one in capitals', '2+3', 5, 'SQRT(9', '√(9'],
    ['and one without a bracket', '2+3', 5, 'sqrt9', '√(9'],
    ['so does a very small one', '1/10000000', 1e-7, '*2', '(1 ÷ 10000000) × 2'],
    ['and a pasted root sign', '2+3', 5, '√(9', '√(9'],
    ['a wrong key does not lose the answer', '2+3', 5, ')', '5)'],
    ['a raised number carries on from it', '2-5', -3, '²', '(−3)^2'],
    ['a power carries on from it', '2+3', 5, '^2', '5^2'],
    ['so does a percent', '2+3', 5, '%', '5%'],
    ['a negative answer gets brackets before a power', '2-5', -3, '^2', '(−3)^2'],
    ['and before a percent, which a power may follow', '2-5', -3, '%^2', '(−3)%^2'],
    ['so does a rounded one', '-1/3', -1 / 3, '^2', '(−0.3333333333333333)^2'],
    ['a rounded answer keeps its digits', '1/3', 1 / 3, '*3', '0.3333333333333333 × 3'],
    ['but not the noise of a float64', '.1+.2', 0.1 + 0.2, '*3', '0.3 × 3'],
    ['the old expression stands in for one with a power of ten', '9*9', 1e21, '/2', '(9 × 9) ÷ 2'],
    ['Backspace edits the old expression', '2+3', 5, '{Backspace}4', '2 + 4'],
  ])('%s', async (_, before, answer, typed, want) => {
    await solve(before, answer)

    await user.keyboard(typed)

    expect(input().value).toBe(want)
    expect(input().selectionStart).toBe(want.length)
    expect(outcome()).toBe('')
  })

  test('works with the keys on screen', async () => {
    await solve('2+3', 5)

    await press('Multiply', '4')

    expect(input().value).toBe('5 × 4')
  })

  test.each([
    ['an answer', '2+3', 5, '√(5)'],
    ['a negative answer', '2-5', -3, '√(−3)'],
    ['a rounded answer, with all its digits', '1/3', 1 / 3, '√(0.3333333333333333)'],
    ['the old expression, if the answer has a power of ten', '9*9', 1e21, '√(9 × 9)'],
  ])('the root key takes the root of %s', async (_, before, answer, want) => {
    await solve(before, answer)

    await press('Square root')

    expect(input().value).toBe(want)
    expect(input().selectionStart).toBe(want.length)
    expect(outcome()).toBe('')
  })

  // jsdom has no keys like that, so this only sends the event that comes before the browser types.
  test('leaves a ^ that the browser insists on typing to the browser', async () => {
    await solve('2-5', -3)

    input().dispatchEvent(
      new InputEvent('beforeinput', { data: '^', inputType: 'insertCompositionText' }),
    )

    expect(input().value).toBe('(−3)')

    // Chromium puts the cursor where it belongs in the old text.
    fireEvent.input(input(), { target: { value: '(−3)^', selectionStart: 4, selectionEnd: 4 } })

    expect(input().value).toBe('(−3)^')
    expect(input().selectionStart).toBe(5)
  })

  test('pasted text at the end carries on from it too', async () => {
    await solve('2+3', 5)

    await user.paste('*4=')

    expect(input().value).toBe('5 × 4')
  })

  test('pasting over the whole expression replaces it', async () => {
    await solve('2+3', 5)
    input().select()

    await user.paste('2+3*4')

    expect(input().value).toBe('2 + 3 × 4')
  })

  test('works after a fix in the middle', async () => {
    await user.keyboard('2+33')
    input().setSelectionRange(5, 5)
    await solve('{Backspace}', 5)

    await user.keyboard('*4')

    expect(input().value).toBe('5 × 4')
  })

  test('a moved cursor edits the old expression', async () => {
    await solve('2+3', 5)
    input().setSelectionRange(1, 1)

    await press('0')

    expect(input().value).toBe('20 + 3')
  })
})

describe('undo', () => {
  const undo = '{Control>}z{/Control}'

  test('takes back one change at a time, also the symbols that a script swapped', async () => {
    await user.keyboard('2*3+4')

    await user.keyboard(undo)
    expect(input().value).toBe('2 × 3 + ')

    await user.keyboard(undo + undo + undo)
    expect(input().value).toBe('2')
  })

  test('has a key on screen, which also takes back what the other keys typed', async () => {
    await press('1', '2', 'Square root')

    await press('Undo')
    expect(input().value).toBe('12')

    await press('Undo')
    expect(input().value).toBe('1')
  })

  test.each(['{Escape}', 'Clear'])('brings back the text after %s', async (how) => {
    await user.keyboard('2+3')
    await (how === 'Clear' ? press(how) : user.keyboard(how))
    // Clearing nothing is not a change.
    await user.keyboard('{Escape}')
    expect(input().value).toBe('')

    await press('Undo')

    expect(input().value).toBe('2 + 3')
  })

  test('brings back the old expression after a new one took its place', async () => {
    fetchMock.mockResolvedValueOnce(result(5))
    await user.keyboard('2+3{Enter}')
    await vi.waitFor(() => expect(outcome()).toBe('5'))
    await user.keyboard('7')

    await user.keyboard(undo)

    expect(input().value).toBe('2 + 3')
  })

  test.each(['{Control>}{Shift>}z{/Shift}{/Control}', '{Control>}y{/Control}'])(
    '%s does the change again',
    async (redo) => {
      await user.keyboard('2*3' + undo + undo + redo)
      expect(input().value).toBe('2 × ')

      await user.keyboard('4' + redo)
      expect(input().value).toBe('2 × 4')
    },
  )

  test('puts the cursor where the change was', async () => {
    await user.keyboard('1234')
    input().setSelectionRange(2, 2)
    await press('Add')

    await press('Undo')

    expect(input().value).toBe('1234')
    expect(input().selectionStart).toBe(2)
  })

  test('drops an old error', async () => {
    await user.keyboard('2+{Enter}')

    await press('Undo')

    expect(outcome()).toBe('')
  })

  test('the key is off when there is nothing to undo', async () => {
    const key = screen.getByRole('button', { name: 'Undo' })
    expect(key.getAttribute('aria-disabled')).toBe('true')

    await press('1')
    expect(key.getAttribute('aria-disabled')).toBe('false')
  })

  test('waits for the answer', async () => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}')

    await user.keyboard(undo)
    await press('Undo')
    expect(input().value).toBe('1 + 2')

    reply(result(3))
    await vi.waitFor(() => expect(outcome()).toBe('3'))
  })
})

describe('an operator right after another one', () => {
  test.each([
    ['5+*', '5 × '],
    ['5-/', '5 ÷ '],
    ['5*+', '5 + '],
    ['5+-', '5 − '],
    // Both go, or the plus would sit behind the ×.
    ['5*-+', '5 + '],
    // These start a negative number.
    ['5*-', '5 × −'],
    ['5--', '5 − −'],
    ['2^-', '2^−'],
  ])('%s gives "%s"', async (keys, want) => {
    await user.keyboard(keys)

    expect(input().value).toBe(want)
    expect(input().selectionStart).toBe(want.length)
  })

  test('takes its place from the keys on screen and in the middle too', async () => {
    await press('5', 'Add', '3')
    input().setSelectionRange(4, 4)

    await press('Multiply')

    expect(input().value).toBe('5 × 3')
    expect(input().selectionStart).toBe(4)
  })

  test('comes back with undo', async () => {
    await user.keyboard('5+*')

    await press('Undo')

    expect(input().value).toBe('5 + ')
  })

  test('stays when it is pasted with more text', async () => {
    await user.keyboard('5+')

    await user.paste('*3')

    expect(input().value).toBe('5 + ×3')
  })
})

describe('help', () => {
  const dialog = () => screen.getByRole<HTMLDialogElement>('dialog', { name: 'Help' })

  beforeEach(() => {
    // jsdom has the element, but not these.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
      fireEvent(this, new Event('close'))
    }
  })

  test('opens from its button and says how the keys and the keyboard work', async () => {
    expect(screen.queryByRole('dialog')).toBeNull()

    await press('Help')

    const { getByText, getByRole } = within(dialog())
    expect(getByRole('img', { name: 'Percent' })).toBeDefined()
    expect(getByText('Percent: 50% = 0.5, and 200 + 10% = 220')).toBeDefined()
    expect(getByText('Ctrl+Y')).toBeDefined()
  })

  test('keeps keys away from the expression while it is open', async () => {
    await user.keyboard('1+2')
    await press('Help')

    fireEvent.keyDown(dialog(), { key: 'Escape' })
    fireEvent.keyDown(dialog(), { key: '=' })
    fireEvent.keyDown(dialog(), { key: 'z', ctrlKey: true })

    expect(input().value).toBe('1 + 2')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('an Escape held to close it does not clear the expression', async () => {
    await user.keyboard('1+2')

    fireEvent.keyDown(input(), { key: 'Escape', repeat: true })

    expect(input().value).toBe('1 + 2')
  })

  test('an undo by the browser does not change the expression behind it', async () => {
    await user.keyboard('1+2')
    await press('Help')

    const undo = new InputEvent('beforeinput', { inputType: 'historyUndo', cancelable: true })
    input().dispatchEvent(undo)

    expect(undo.defaultPrevented).toBe(true)
    expect(input().value).toBe('1 + 2')
  })

  test('stays open when text selected in it ends outside', async () => {
    await press('Help')

    fireEvent.mouseDown(screen.getByRole('heading', { name: 'On screen' }))
    fireEvent.click(dialog())

    expect(dialog().open).toBe(true)
  })

  test('typing goes on at the same place after it closes', async () => {
    await user.keyboard('1234')
    input().setSelectionRange(2, 2)
    await press('Help')

    // What a browser does on a click in the help. jsdom does not.
    input().setSelectionRange(0, 0)
    input().blur()
    dialog().close()
    await user.keyboard('7')

    expect(input().value).toBe('12734')
  })

  test('typing carries on from an answer that arrived while it was open', async () => {
    const send = holdNextReply()
    await user.keyboard('1+2{Enter}')
    await press('Help')
    await act(async () => send(result(3)))

    dialog().close()
    await user.keyboard('+')

    expect(input().value).toBe('3 + ')
  })

  test('closes on a click outside, but not inside', async () => {
    await press('Help')

    await user.click(screen.getByRole('heading', { name: 'On screen' }))
    expect(dialog().open).toBe(true)

    await user.click(dialog())
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('what happened, for a screen reader', () => {
  const announcement = () => document.querySelector('[aria-live="polite"]')!.firstChild!
  const spoken = () => announcement().textContent

  test('say what they typed', async () => {
    await press('7')
    expect(spoken()).toBe('7')

    await press('Multiply')
    expect(spoken()).toBe('Multiply')
  })

  test('say the same digit twice', async () => {
    await press('7')
    const first = announcement()

    await press('7')

    expect(announcement()).not.toBe(first)
  })

  test('say what is gone', async () => {
    await press('1', 'Add', '2', 'Backspace')
    expect(spoken()).toBe('Deleted: 2')

    await press('Backspace')
    expect(spoken()).toBe('Deleted: Add')

    await press('Undo')
    expect(spoken()).toBe('1 + ')

    await press('Clear')
    expect(spoken()).toBe('Cleared')
  })

  test('say only what is gone when the operator after it loses its spaces', async () => {
    await user.keyboard('5+3')
    input().setSelectionRange(1, 1)

    await press('Backspace')

    expect(input().value).toBe('+3')
    expect(spoken()).toBe('Deleted: 5')
  })

  test('say that the calculation stopped', async () => {
    holdNextReply()
    await user.keyboard('1+2{Enter}')

    await press('Clear')

    expect(spoken()).toBe('Stopped')
  })

  test('says what Escape and the undo keys did too', async () => {
    await user.keyboard('1+2{Escape}')
    expect(spoken()).toBe('Cleared')

    await user.keyboard('{Control>}z{/Control}')
    expect(spoken()).toBe('1 + 2')

    await user.keyboard('{Control>}y{/Control}')
    expect(spoken()).toBe('Empty')

    holdNextReply()
    await user.keyboard('1+2{Enter}{Escape}')
    expect(spoken()).toBe('Stopped')
  })

  test('leaves typing on a keyboard to the field', async () => {
    await user.keyboard('12')

    expect(spoken()).toBe('')
  })
})

describe('copying the answer', () => {
  const answer = () => screen.getByText('−3', { selector: '.group' })
  const clipboardData = { setData: vi.fn() }

  beforeEach(async () => {
    clipboardData.setData.mockClear()
    await user.keyboard('-3{Enter}')
    await vi.waitFor(() => expect(outcome()).toBe('−3'))
  })

  afterEach(() => getSelection()?.removeAllRanges())

  test('takes all of it if a part is selected, with a minus that other programs read', () => {
    getSelection()!.selectAllChildren(answer())

    fireEvent.copy(answer(), { clipboardData })

    expect(clipboardData.setData).toHaveBeenCalledExactlyOnceWith('text/plain', '-3')
    expect(screen.getByText('Copied', { selector: '.copied' })).toBeDefined()
  })

  test('works from the keyboard with nothing selected', () => {
    fireEvent.copy(input(), { clipboardData })

    expect(clipboardData.setData).toHaveBeenCalledExactlyOnceWith('text/plain', '-3')
    expect(screen.getAllByText('Copied')).toHaveLength(2)
    expect(outcome()).toBe('−3')
  })

  test('leaves a copy of the expression to the browser', () => {
    input().setSelectionRange(0, 2)

    expect(fireEvent.copy(input(), { clipboardData })).toBe(true)

    expect(clipboardData.setData).not.toHaveBeenCalled()
  })

  test('does nothing without an answer', async () => {
    await user.keyboard('+1')

    expect(fireEvent.copy(input(), { clipboardData })).toBe(true)
  })

  test('works with a click, and says so until the expression changes', async () => {
    await user.click(answer())

    expect(await navigator.clipboard.readText()).toBe('-3')
    expect(screen.getByText('Copied', { selector: '.copied' })).toBeDefined()

    await user.keyboard('+')
    expect(screen.queryByText('Copied', { selector: '.copied' })).toBeNull()
  })

  test('selects the answer if the browser does not allow the copy', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('not allowed'))

    await user.click(answer())

    expect(getSelection()!.toString()).toBe('−3')
    expect(screen.queryByText('Copied')).toBeNull()
  })
})

test('marks a rounded answer without changing its text', async () => {
  fetchMock.mockResolvedValueOnce(result(1 / 3))

  await user.keyboard('1/3{Enter}')

  await vi.waitFor(() => expect(outcome()).toBe('0.333333333333'))
  expect(screen.getByRole('img', { name: 'about' })).toBeDefined()
})

test('shows a long answer with gaps that are not part of the text', async () => {
  await user.keyboard('-1234567.8901{Enter}')

  await vi.waitFor(() => expect(outcome()).toBe('−1234567.8901'))
  const groups = screen.getByRole('status').querySelectorAll('.group')
  expect(Array.from(groups, (group) => group.textContent)).toEqual(['−1', '234', '567'])
})

test.each([
  ['', '{Enter}'],
  ['  ', '='],
])('does nothing for an empty expression ("%s")', async (text, submit) => {
  await user.keyboard(text + submit)

  expect(outcome()).toBe('')
  expect(document.activeElement).toBe(input())
})

describe('after a reload', () => {
  function reload() {
    cleanup()
    render(<Calculator />)
  }

  test('the expression is still there, with the cursor at the end', async () => {
    await user.keyboard('12+3')

    reload()

    expect(input().value).toBe('12 + 3')
    expect(input().selectionStart).toBe(6)
    await user.keyboard('4')
    expect(input().value).toBe('12 + 34')
  })

  test('the answer is gone, and typing edits the expression', async () => {
    fetchMock.mockResolvedValueOnce(result(3))
    await user.keyboard('1+2{Enter}')
    await vi.waitFor(() => expect(outcome()).toBe('3'))

    reload()

    expect(outcome()).toBe('')
    await user.keyboard('0')
    expect(input().value).toBe('1 + 20')
  })

  test('a cleared expression stays cleared', async () => {
    await user.keyboard('12{Escape}')

    reload()

    expect(input().value).toBe('')
  })

  test('undo starts fresh, and still takes back a clear', async () => {
    await user.keyboard('12')
    reload()

    await press('Undo')
    expect(input().value).toBe('12')

    await press('Clear', 'Undo')
    expect(input().value).toBe('12')
  })

  test('the end stays in view when the font arrives late and needs more lines', async () => {
    await user.keyboard('1234567')
    let fontArrives!: () => void
    const ready = new Promise<void>((resolve) => (fontArrives = resolve))
    Object.defineProperty(document, 'fonts', { value: { ready }, configurable: true })
    let lines = 5
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100)
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => lines * 20)
    Range.prototype.getBoundingClientRect = () => ({ top: (lines - 1) * 20, bottom: lines * 20 }) as DOMRect
    reload()
    expect(input().scrollTop).toBe(0)

    lines = 7
    await act(async () => fontArrives())

    expect(input().scrollTop).toBe(40)
    expect(input().hasAttribute('data-cut-bottom')).toBe(false)
    Reflect.deleteProperty(document, 'fonts')
  })

  test('text too big to save does not bring back older text', async () => {
    await user.keyboard('12')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    await user.keyboard('3')

    reload()

    expect(input().value).toBe('')
  })

  test('an empty field works when its example text is too tall for it', () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(20)
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(40)

    reload()

    expect(input().value).toBe('')
  })

  test('a browser that blocks storage starts empty and still works', async () => {
    await user.keyboard('12')
    const blocked = () => {
      throw new DOMException('Blocked', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)

    reload()

    expect(input().value).toBe('')
    await user.keyboard('7')
    expect(input().value).toBe('7')
  })
})

describe('errors', () => {
  test('a syntax error makes no calls and keeps the expression', async () => {
    await user.keyboard('1 + 2 +{Enter}')

    expect(outcome()).toBe('Add a number after "+"')
    expect(input().value).toBe('1 + 2 + ')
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

    await vi.waitFor(() => expect(outcome()).toBe(
        'Cannot reach the server. Check your connection and try again.',
      ),
    )
  })

  test('a missing number puts the cursor where it goes, so typing fixes it', async () => {
    await user.paste('2+/3')
    await press('Equals')
    expect(outcome()).toBe('Add a number between "+" and "÷"')

    await press('6')

    expect(input().value).toBe('2 + 6 ÷ 3')
  })

  test('a gap in a number is selected, so an operator goes there and Backspace removes it', async () => {
    await user.click(input())
    await user.paste('12 345')

    await user.keyboard('{Enter}+')
    expect(input().value).toBe('12 + 345')

    await user.keyboard('{Control>}z{/Control}{Enter}{Backspace}')
    expect(input().value).toBe('12345')
  })

  test('a wrong character is selected, so typing replaces it', async () => {
    await user.keyboard('2$3{Enter}')
    expect(outcome()).toBe('Remove "$"')

    await user.keyboard('+')

    expect(input().value).toBe('2 + 3')
  })

  test('a math error selects the part to fix, so typing replaces it', async () => {
    fetchMock.mockResolvedValueOnce(result(0)).mockResolvedValueOnce(divisionByZero())
    await user.keyboard('5/(3-3)+1{Enter}')
    await vi.waitFor(() => expect(outcome()).toBe('Cannot divide by zero'))

    await press('2')

    expect(input().value).toBe('5 ÷ 2 + 1')
  })

  test('are in the right place after a key on screen makes a root', async () => {
    await user.keyboard('sq5rt(9)+$')
    input().setSelectionRange(3, 3)
    await press('Backspace')
    expect(input().value).toBe('√(9) + $')

    await user.keyboard('{Enter}')

    expect(outcome()).toBe('Remove "$"')
    expect(input().selectionStart).toBe(7)
  })

  test('too much text is selected, so Backspace removes it', async () => {
    await user.paste('1'.repeat(103))
    await user.keyboard('{Enter}')
    expect(outcome()).toBe('Remove 3 characters (100 at most)')

    await press('Backspace')

    expect(input().value).toBe('1'.repeat(100))
  })

  test('are linked to the input', async () => {
    expect(input().getAttribute('aria-invalid')).toBe('false')

    await user.keyboard('2+{Enter}')

    expect(input().getAttribute('aria-invalid')).toBe('true')
    const description = document.getElementById(input().getAttribute('aria-describedby')!)
    expect(description?.textContent).toBe('Add a number after "+"')
  })

  test('an API error does not mark the expression as invalid', async () => {
    fetchMock.mockResolvedValueOnce(divisionByZero())

    await user.keyboard('1/0{Enter}')

    await vi.waitFor(() => expect(outcome()).toBe('Cannot divide by zero'))
    expect(input().getAttribute('aria-invalid')).toBe('false')
  })

  test('the same error twice is new to a screen reader', async () => {
    await user.keyboard('2+{Enter}')
    const first = screen.getByRole('status').firstElementChild

    await user.keyboard('{Enter}')

    expect(screen.getByRole('status').firstElementChild).not.toBe(first)
  })
})

describe('while an answer is on its way', () => {
  test('waits with keys until the answer is there, and ignores a second submit', async () => {
    const reply = holdNextReply()
    await user.keyboard('12 + 8{Enter}')

    await user.keyboard('{Enter}*5')
    await press('Backspace', '3')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(input().value).toBe('12 + 8')

    reply(result(20))
    await vi.waitFor(() => expect(input().value).toBe('20 × 3'))
    expect(outcome()).toBe('')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  // Chrome does this, but user-event does not.
  test('a key that also reaches the locked field counts once', async () => {
    const reply = holdNextReply()
    await user.keyboard('12+8{Enter}3')

    input().dispatchEvent(
      new InputEvent('beforeinput', { data: '3', inputType: 'insertText', cancelable: true }),
    )
    expect(input().value).toBe('12 + 8')

    reply(result(20))
    await vi.waitFor(() => expect(input().value).toBe('3'))
  })

  test('a whole new expression can wait, and so can the one after it', async () => {
    const reply = holdNextReply()
    fetchMock.mockResolvedValueOnce(result(31)).mockResolvedValueOnce(result(62))
    await user.keyboard('12+8{Enter}')

    await user.keyboard('30+1{Enter}*2=')
    reply(result(20))

    await vi.waitFor(() => expect(outcome()).toBe('62'))
    expect(input().value).toBe('31 × 2')
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(init!.body as string))).toEqual([
      { a: 12, b: 8 },
      { a: 30, b: 1 },
      { a: 31, b: 2 },
    ])
  })

  test('= twice in a row submits once, also after keys that waited', async () => {
    const reply = holdNextReply()
    fetchMock.mockResolvedValueOnce(result(15))
    await user.keyboard('1+2{Enter}')
    await press('Equals')

    await user.keyboard('*5{Enter}{Enter}')
    await press('Equals')
    reply(result(3))

    await vi.waitFor(() => expect(outcome()).toBe('15'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('keys after a submit of nothing do not get stuck', async () => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}')

    await user.keyboard('{Backspace}{Backspace}{Backspace}{Enter}7')
    reply(result(3))

    await vi.waitFor(() => expect(input().value).toBe('7'))
  })

  test.each([
    ['a paste', () => user.paste('30')],
    ['an arrow key', () => user.keyboard('{ArrowLeft}')],
    ['undo', () => user.keyboard('{Control>}z{/Control}')],
    ['a key that waits for the next letter', () => user.keyboard('{Dead}')],
  ])('drops what comes after %s, which cannot wait', async (_, action) => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}')

    await action()
    await user.keyboard('+1{Enter}')
    reply(result(3))

    await vi.waitFor(() => expect(outcome()).toBe('3'))
    expect(input().value).toBe('1 + 2')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('a typed root can wait too', async () => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}')

    await user.keyboard('sqrt(9)')
    reply(result(3))

    await vi.waitFor(() => expect(input().value).toBe('√(9)'))
  })

  test('the root key can wait too, and takes the root of the answer', async () => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}')

    await press('Square root')
    reply(result(3))

    await vi.waitFor(() => expect(input().value).toBe('√(3)'))
  })

  test('drops the waiting keys on an error, because they were meant for an answer', async () => {
    const reply = holdNextReply()
    await user.keyboard('1/0{Enter}')

    await user.keyboard('*3{Enter}')
    reply(divisionByZero())

    await vi.waitFor(() => expect(outcome()).toBe('Cannot divide by zero'))
    expect(input().value).toBe('1 ÷ 0')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('shows the keys that wait, up to one that cannot', async () => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}*4')
    await vi.waitFor(() => expect(outcome()).toBe('Calculating… Then "×4". Press C to stop.'))

    await press('Square root', '9')
    expect(outcome()).toBe('Calculating… Then "×4√(9". Press C to stop.')

    await user.keyboard('{ArrowLeft}7')
    expect(outcome()).toBe('Calculating… Then "×4√(9". Press C to stop.')

    reply(result(3))
    await vi.waitFor(() => expect(input().value).toBe('3 × 4√(9'))
  })

  test('shows the keys that still wait after the next submit', async () => {
    const reply = holdNextReply()
    holdNextReply()
    await user.keyboard('1+2{Enter}*4{Enter}+5')

    reply(result(3))

    await vi.waitFor(() => expect(outcome()).toBe('Calculating… Then "+5". Press C to stop.'))
    expect(input().value).toBe('3 × 4')
  })

  test('shows only the last of many waiting keys', async () => {
    holdNextReply()
    await user.keyboard('1+2{Enter}*1234567890123456789012')

    await vi.waitFor(() =>
      expect(outcome()).toBe('Calculating… Then "…3456789012". Press C to stop.'),
    )
  })

  test('says so only if it takes long', async () => {
    const reply = holdNextReply()
    await user.keyboard('1+2{Enter}')
    expect(outcome()).toBe('')

    await vi.waitFor(() => expect(outcome()).toBe('Calculating… Press C to stop.'))

    reply(result(3))
    await vi.waitFor(() => expect(outcome()).toBe('3'))
  })

  test.each(['{Escape}', 'c', 'C', 'Clear'])('%s stops it and keeps the expression', async (how) => {
    fetchMock.mockImplementation(
      (_, init) =>
        new Promise((_, reject) => {
          const signal = init!.signal!
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )
    await user.keyboard('1+2+3{Enter}4')

    await (how === 'Clear' ? press(how) : user.keyboard(how))

    // Leaves time for the call to fail, which must not show as an error.
    await new Promise((resolve) => setTimeout(resolve))
    expect(outcome()).toBe('')
    expect(input().value).toBe('1 + 2 + 3')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.lastCall![1]!.signal!.aborted).toBe(true)
  })

  test('a held c stops it and types nothing', async () => {
    holdNextReply()
    await user.keyboard('1+2{Enter}')

    await user.keyboard('{c>3/}')

    expect(input().value).toBe('1 + 2')
  })

  test.each([
    ['an answer', () => result(3)],
    ['an error', divisionByZero],
  ])('unlocks after %s', async (_, response) => {
    const reply = holdNextReply()
    await user.keyboard('1 + 2{Enter}')
    reply(response())
    await vi.waitFor(() => expect(outcome()).not.toBe(''))

    await press('Backspace', '9')
    await user.keyboard('0')

    expect(input().value).toBe('1 + 90')
  })
})
