import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { ApiError, MathError } from '../api/client.ts'
import { cursorAt, ExpressionError, type Range } from '../expression/errors.ts'
import { parse } from '../expression/parse.ts'
import { toKeySymbols } from '../expression/symbols.ts'
import { Answer } from './Answer.tsx'
import './calculator.css'
import { continueFrom } from './continueFrom.ts'
import { evaluate } from './evaluate.ts'
import { useHold } from './useHold.ts'
import { endOfChange, useUndo } from './useUndo.ts'

type Outcome =
  | { kind: 'none' }
  | { kind: 'loading'; calls: AbortController }
  | { kind: 'result'; value: number }
  | { kind: 'error'; message: string; inExpression: boolean }

type Key = {
  /** What the key types, unless it has an action. */
  text: string
  action?: 'clear' | 'backspace' | 'undo' | 'submit'
  /** For screen readers, which may skip or misread a symbol. */
  name?: string
  /** What the key shows, if that is not its text. */
  face?: ReactNode
  /** Shows on hover, for keys that are not clear on their own. */
  hint?: string
}

/** The root key types all of this at once, so one Backspace removes it. */
const ROOT = '√('

const KEYS: Key[] = [
  { text: 'C', name: 'Clear', action: 'clear', hint: 'Clear (Esc)' },
  { text: '(', name: 'Open bracket' },
  { text: ')', name: 'Close bracket' },
  { text: '⌫', name: 'Backspace', action: 'backspace', face: <Icon path="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" /> },
  {
    text: ROOT,
    name: 'Square root',
    // The font has no root sign.
    face: <Icon path="M4 13l3-2 4 8 4-14h6" />,
    hint: '√(9) = 3. You can also type sqrt.',
  },
  { text: '^', name: 'Power', face: <span className="raised-sign">^</span>, hint: '2^3 = 8' },
  { text: '%', name: 'Percent', hint: '50% = 0.5, and 200 + 10% = 220' },
  { text: '÷', name: 'Divide' },
  { text: '7' },
  { text: '8' },
  { text: '9' },
  { text: '×', name: 'Multiply' },
  { text: '4' },
  { text: '5' },
  { text: '6' },
  { text: '−', name: 'Subtract' },
  { text: '1' },
  { text: '2' },
  { text: '3' },
  { text: '+', name: 'Add' },
  {
    text: 'undo',
    name: 'Undo',
    action: 'undo',
    face: <Icon path="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9" />,
    hint: 'Undo (Ctrl+Z)',
  },
  { text: '0' },
  { text: '.', name: 'Decimal point' },
  { text: '=', name: 'Equals', action: 'submit' },
]

const NO_OUTCOME: Outcome = { kind: 'none' }

export function Calculator() {
  const { text, change, go, canUndo } = useUndo()
  const [outcome, setOutcome] = useState<Outcome>(NO_OUTCOME)
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const loading = outcome.kind === 'loading'
  const failed = outcome.kind === 'error'

  function focusInput() {
    input.current!.focus({ preventScroll: true })
  }

  /** Drops the old outcome too, so an answer never sits under a different expression. */
  function edit(newText: string) {
    change(newText)
    setOutcome(NO_OUTCOME)
  }

  /** Undo (-1) or redo (1). */
  function travel(step: -1 | 1) {
    if (loading) {
      return
    }
    const newText = flushSync(() => {
      const restored = go(step)
      if (restored !== undefined) {
        setOutcome(NO_OUTCOME)
      }
      return restored
    })
    if (newText !== undefined) {
      select(cursorAt(endOfChange(text, newText)))
    }
  }

  async function submit() {
    if (loading) {
      return
    }
    if (text.trim() === '') {
      focusInput()
      return
    }
    const calls = new AbortController()
    setAttempt(attempt + 1)
    setOutcome({ kind: 'loading', calls })
    try {
      const value = await evaluate(parse(text), calls.signal)
      setOutcome({ kind: 'result', value })
      // The next key comes after the answer, even if the last edit was in the middle.
      select(cursorAt(text.length))
    } catch (error) {
      if (!calls.signal.aborted) {
        showError(error)
      }
    }
  }

  function showError(error: unknown) {
    const inExpression = error instanceof ExpressionError
    const isForUser = inExpression || error instanceof ApiError
    const message = isForUser ? error.message : 'Something went wrong'
    setOutcome({ kind: 'error', message, inExpression })
    if ((inExpression || error instanceof MathError) && error.range !== undefined) {
      // A selection only shows in a field that has the focus.
      focusInput()
      select(error.range)
    }
  }

  /** Stops the calls if there are any, and keeps the expression. If not, empties the field. */
  function cancelOrClear() {
    if (outcome.kind === 'loading') {
      outcome.calls.abort()
      setOutcome(NO_OUTCOME)
      return
    }
    edit('')
  }

  function press(key: Key) {
    if (key.action === 'clear') {
      cancelOrClear()
    } else if (loading) {
      return
    } else if (key.action === undefined) {
      if (!typeAfterAnswer(key.text)) {
        replaceSelection(key.text)
      }
    } else if (key.action === 'undo') {
      travel(-1)
    }
  }

  const holdBackspace = useHold(() => {
    if (!loading) {
      backspace()
    }
  })

  function isAfterRoot(): boolean {
    const { selectionStart, selectionEnd } = input.current!
    return selectionStart === selectionEnd && text.endsWith(ROOT, selectionStart)
  }

  function backspace() {
    const field = input.current!
    const start = field.selectionStart!
    if (start === field.selectionEnd) {
      const length = isAfterRoot() ? ROOT.length : 1
      field.setSelectionRange(Math.max(0, start - length), start)
    }
    replaceSelection('')
  }

  /** Types at the cursor if nothing is selected. */
  function replaceSelection(added: string) {
    const field = input.current!
    const start = field.selectionStart!
    enter(text.slice(0, start) + added + text.slice(field.selectionEnd!), start + added.length)
  }

  /** Cleans up new text first. A deleted character can turn it into a root too, as in sq5rt. */
  function enter(typed: string, cursor: number) {
    const newText = clean(typed)
    editAtCursor(newText, Math.min(typedSymbols(typed.slice(0, cursor)).length, newText.length))
  }

  function editAtCursor(newText: string, cursor: number) {
    // React moves the cursor to the end when it changes the field, so wait for that, then move it.
    flushSync(() => edit(newText))
    select(cursorAt(cursor))
  }

  function type({ target }: ChangeEvent<HTMLTextAreaElement>) {
    if (clean(target.value) === target.value) {
      edit(target.value)
    } else {
      enter(target.value, target.selectionStart!)
    }
  }

  /**
   * Returns false if this is not typing right after an answer, and leaves it to the caller.
   * If the browser adds the text itself, this only puts the right text in front of it.
   */
  function typeAfterAnswer(added: string, browserAddsIt = false): boolean {
    // With a selection, the start is before the end of the text.
    if (outcome.kind !== 'result' || input.current!.selectionStart !== text.length) {
      return false
    }
    // A space alone does not say yet whether to carry on or to start again.
    if (added.trim() !== '') {
      const before = continueFrom(text, outcome.value, added)
      const newText = browserAddsIt ? before : before + added
      editAtCursor(newText, newText.length)
      if (browserAddsIt) {
        // The browser works out the cursor from the old text, so put it right once the new text is in.
        const field = input.current!
        const moveToEnd = () => select(cursorAt(field.value.length))
        field.addEventListener('input', moveToEnd, { once: true })
      }
    }
    return true
  }

  function select({ start, end }: Range) {
    const field = input.current!
    field.setSelectionRange(start, end)
    scrollToSelection(field, mirror.current!)
  }

  function submitForm(event: SubmitEvent) {
    event.preventDefault()
    void submit()
  }

  /** Lets people switch between tapping and typing. */
  function keepFocusInInput(event: MouseEvent) {
    event.preventDefault()
    focusInput()
  }

  /** A click on empty space keeps the cursor in the input. Selecting the answer to copy it does not. */
  function focusUnlessSelecting() {
    if (getSelection()?.isCollapsed) {
      focusInput()
    }
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const focused = document.activeElement
    if (event.key === 'Escape') {
      cancelOrClear()
    } else if (event.ctrlKey || event.metaKey || event.altKey) {
      const key = event.key.toLowerCase()
      const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey)
      if ((key === 'z' || isRedo) && !event.altKey) {
        event.preventDefault()
        travel(isRedo ? 1 : -1)
      }
    } else if (event.key === '=' || (event.key === 'Enter' && !(focused instanceof HTMLButtonElement))) {
      event.preventDefault()
      void submit()
    } else if (/^([^ ]|Backspace|Dead)$/.test(event.key) && focused !== input.current) {
      // The browser types into whatever has the focus once this returns. "Dead" is a key that waits
      // for the next letter, as ^ does on many keyboards.
      focusInput()
    }
  })

  const onBeforeInput = useEffectEvent((event: InputEvent) => {
    // Undo can also come from a menu, or from shaking a phone.
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault()
      travel(event.inputType === 'historyUndo' ? -1 : 1)
      return
    }
    if (event.inputType === 'deleteContentBackward' && event.cancelable && isAfterRoot()) {
      event.preventDefault()
      backspace()
      return
    }
    // On many keyboards ^ waits for the next letter, and then the browser does not let anyone stop it.
    if (event.data && typeAfterAnswer(clean(event.data), !event.cancelable)) {
      event.preventDefault()
    }
  })

  useEffect(() => {
    const field = input.current!
    // On the document, so typing works wherever the focus is.
    document.addEventListener('keydown', onKeyDown)
    // Not the React prop, which is a different event: it does not see every paste.
    field.addEventListener('beforeinput', onBeforeInput)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      field.removeEventListener('beforeinput', onBeforeInput)
    }
  }, [])

  useLayoutEffect(() => markCutEdges(input.current!), [text])

  return (
    <main className="page">
      <form className="calculator" onSubmit={submitForm} aria-busy={loading}>
        <div className="screen" onClick={focusUnlessSelecting}>
          <h1 className="title">Calculator</h1>
          <label className="visually-hidden" htmlFor="expression">
            Expression
          </label>
          <div
            className="field"
            style={{ '--length': Math.max(1, text.length) } as CSSProperties}
          >
            {/* Takes as many lines as the text needs, and the field on top of it follows. */}
            <div ref={mirror} className="expression mirror" aria-hidden="true">
              {text}
            </div>
            <textarea
              ref={input}
              id="expression"
              className="expression"
              rows={1}
              placeholder="Try (2 + 3) × 4"
              value={text}
              onChange={type}
              onScroll={(event) => markCutEdges(event.currentTarget)}
              readOnly={loading}
              aria-invalid={failed && outcome.inExpression}
              aria-describedby={failed ? 'outcome' : undefined}
              // The keypad is the phone keyboard.
              inputMode="none"
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
          </div>
          <output id="outcome" className="outcome" htmlFor="expression">
            {/* A new key each time, so the same error twice is shown and announced twice. */}
            <OutcomeText key={attempt} outcome={outcome} />
          </output>
        </div>
        <div className="keypad" onMouseDown={keepFocusInInput}>
          {KEYS.map((key) => (
            <button
              key={key.text}
              type={key.action === 'submit' ? 'submit' : 'button'}
              className={`key ${keyStyle(key)}`}
              aria-label={key.name}
              title={key.hint}
              // Not `disabled`, which would drop the focus of someone who tabs to the keys.
              aria-disabled={
                (loading && key.action !== 'clear') || (key.action === 'undo' && !canUndo)
              }
              onClick={() => press(key)}
              {...(key.action === 'backspace' && holdBackspace)}
            >
              {key.face ?? key.text}
            </button>
          ))}
        </div>
      </form>
    </main>
  )
}

/** Pasted sums often end in "=", which is what submitting is for. */
function clean(typed: string): string {
  return typedSymbols(typed).replace(/=\s*$/, '')
}

/** Puts it all on one line. Also reads 5² as 5^2, because on Linux a ^ that waits for the next letter turns a 2 into ². */
function typedSymbols(typed: string): string {
  const plain = typed.replace(/[⁰¹²³⁴-⁾]+/g, (raised) => `^${raised.normalize('NFKC')}`)
  return toKeySymbols(plain).replace(/\s*\n\s*/g, ' ')
}

/**
 * Chrome does this for real typing, but not for text or a selection that a script puts in.
 * A field does not tell where its lines are. The mirror has the same lines, and it does.
 */
function scrollToSelection(field: HTMLTextAreaElement, mirror: HTMLElement) {
  if (field.scrollHeight <= field.clientHeight) {
    return
  }
  const range = document.createRange()
  const text = mirror.firstChild!
  range.setStart(text, field.selectionStart)
  range.setEnd(text, field.selectionEnd)
  const { top, bottom } = range.getBoundingClientRect()
  const textTop = mirror.getBoundingClientRect().top
  field.scrollTop = Math.min(
    top - textTop,
    Math.max(field.scrollTop, bottom - textTop - field.clientHeight),
  )
}

/** Tells the CSS which edges to fade, to show that there is more text there. */
function markCutEdges(field: HTMLTextAreaElement) {
  const hiddenBelow = field.scrollHeight - field.clientHeight - field.scrollTop
  field.toggleAttribute('data-cut-top', field.scrollTop > 1)
  field.toggleAttribute('data-cut-bottom', hiddenBelow > 1)
}

function keyStyle({ text, action }: Key): string {
  if (action === 'submit') {
    return 'key-equals'
  }
  if (/[\d.]/.test(text)) {
    return ''
  }
  return '^÷×−+'.includes(text) ? 'key-command key-operator' : 'key-command'
}

function OutcomeText({ outcome }: { outcome: Outcome }) {
  switch (outcome.kind) {
    case 'none':
      return null
    case 'loading':
      return <span className="loading">Calculating… Press C to stop.</span>
    case 'error':
      return <span className="error">{outcome.message}</span>
    case 'result':
      return <Answer value={outcome.value} />
  }
}

function Icon({ path }: { path: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}
