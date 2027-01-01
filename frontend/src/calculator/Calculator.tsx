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
import { ApiError } from '../api/client.ts'
import { ExpressionError, type Range } from '../expression/errors.ts'
import { parse } from '../expression/parse.ts'
import { toKeySymbols } from '../expression/symbols.ts'
import { Answer } from './Answer.tsx'
import './calculator.css'
import { continueFrom } from './continueFrom.ts'
import { evaluate } from './evaluate.ts'

type Outcome =
  | { kind: 'none' }
  | { kind: 'loading'; calls: AbortController }
  | { kind: 'result'; value: number }
  | { kind: 'error'; message: string; inExpression: boolean }

type Key = {
  /** What the key types, unless it has an action. */
  text: string
  action?: 'clear' | 'backspace' | 'submit'
  /** For screen readers, which may skip or misread a symbol. */
  name?: string
  /** What the key shows, if that is not its text. */
  face?: ReactNode
}

const KEYS: Key[] = [
  { text: 'C', name: 'Clear', action: 'clear' },
  { text: '(', name: 'Open bracket' },
  { text: ')', name: 'Close bracket' },
  { text: '⌫', name: 'Backspace', action: 'backspace', face: <Icon path="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" /> },
  // The font has no root sign.
  { text: 'sqrt(', name: 'Square root', face: <Icon path="M4 13l3-2 4 8 4-14h6" /> },
  { text: '^', name: 'Power' },
  { text: '%', name: 'Percent' },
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
  { text: '0' },
  { text: '.', name: 'Decimal point' },
  { text: '=', name: 'Equals', action: 'submit' },
]

export function Calculator() {
  const [text, setText] = useState('')
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'none' })
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const clearedText = useRef('')
  const loading = outcome.kind === 'loading'
  const failed = outcome.kind === 'error'

  function focusInput() {
    input.current!.focus({ preventScroll: true })
  }

  /** Drops the old outcome too, so an answer never sits under a different expression. */
  function edit(newText: string) {
    setText(newText)
    setOutcome({ kind: 'none' })
    clearedText.current = ''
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
      select({ start: text.length, end: text.length })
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
    if (inExpression && error.range !== undefined) {
      // A selection only shows in a field that has the focus.
      focusInput()
      select(error.range)
    }
  }

  /** Stops the calls if there are any, and keeps the expression. If not, empties the field. */
  function cancelOrClear() {
    if (outcome.kind === 'loading') {
      outcome.calls.abort()
      setOutcome({ kind: 'none' })
      return
    }
    const lastText = text || clearedText.current
    edit('')
    clearedText.current = lastText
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
    } else if (key.action === 'backspace') {
      backspace()
    }
  }

  function backspace() {
    const field = input.current!
    const start = field.selectionStart!
    if (start === field.selectionEnd) {
      // The root key adds all of this at once, and a phone has no letters to fix half of it.
      const length = text.endsWith('sqrt(', start) ? 'sqrt('.length : 1
      field.setSelectionRange(Math.max(0, start - length), start)
    }
    replaceSelection('')
  }

  /** Types at the cursor if nothing is selected. */
  function replaceSelection(added: string) {
    const field = input.current!
    const start = field.selectionStart!
    const newText = text.slice(0, start) + added + text.slice(field.selectionEnd!)
    editAtCursor(newText, start + added.length)
  }

  function editAtCursor(newText: string, cursor: number) {
    // React moves the cursor to the end when it changes the field, so wait for that, then move it.
    flushSync(() => edit(newText))
    select({ start: cursor, end: cursor })
  }

  function type({ target }: ChangeEvent<HTMLInputElement>) {
    const newText = clean(target.value)
    if (newText === target.value) {
      edit(newText)
    } else {
      const beforeCursor = target.value.slice(0, target.selectionStart!)
      editAtCursor(newText, Math.min(typedSymbols(beforeCursor).length, newText.length))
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
        const moveToEnd = () => select({ start: field.value.length, end: field.value.length })
        field.addEventListener('input', moveToEnd, { once: true })
      }
    }
    return true
  }

  function select({ start, end }: Range) {
    const field = input.current!
    field.setSelectionRange(start, end)
    scrollToSelection(field)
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
      const isUndo = event.key.toLowerCase() === 'z' && !event.shiftKey && !event.altKey
      // The browser cannot undo a clear, because a script did it.
      if (isUndo && text === '' && clearedText.current !== '') {
        event.preventDefault()
        edit(clearedText.current)
      }
    } else if (event.key === '=' || (event.key === 'Enter' && focused === document.body)) {
      event.preventDefault()
      void submit()
    } else if (/^([^ ]|Backspace|Dead)$/.test(event.key) && focused !== input.current) {
      // The browser types into whatever has the focus once this returns. "Dead" is a key that waits
      // for the next letter, as ^ does on many keyboards.
      focusInput()
    }
  })

  const onBeforeInput = useEffectEvent((event: InputEvent) => {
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
          <div className="field">
            <input
              ref={input}
              id="expression"
              className="expression"
              style={{ '--length': Math.max(1, text.length) } as CSSProperties}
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
              // Not `disabled`, which would drop the focus of someone who tabs to the keys.
              aria-disabled={loading && key.action !== 'clear'}
              onClick={() => press(key)}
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

/** Also reads 5² as 5^2, because on Linux a ^ that waits for the next letter turns a 2 into ². */
function typedSymbols(typed: string): string {
  const plain = typed.replace(/[⁰¹²³⁴-⁾]+/g, (raised) => `^${raised.normalize('NFKC')}`)
  return toKeySymbols(plain)
}

/** Chrome does this for real typing, but not for text or a selection that a script puts in. */
function scrollToSelection(field: HTMLInputElement) {
  if (field.scrollWidth <= field.clientWidth) {
    return
  }
  const canvas = document.createElement('canvas').getContext('2d')!
  canvas.font = getComputedStyle(field).font
  const widthUpTo = (end: number) => canvas.measureText(field.value.slice(0, end)).width
  const start = widthUpTo(field.selectionStart!)
  const end = widthUpTo(field.selectionEnd!)
  field.scrollLeft = Math.min(start, Math.max(field.scrollLeft, end - field.clientWidth))
}

/** Tells the CSS which edges to fade, to show that there is more text there. */
function markCutEdges(field: HTMLInputElement) {
  const hiddenRight = field.scrollWidth - field.clientWidth - field.scrollLeft
  field.toggleAttribute('data-cut-left', field.scrollLeft > 1)
  field.toggleAttribute('data-cut-right', hiddenRight > 1)
}

function keyStyle({ text, action }: Key): string {
  if (action === 'submit') {
    return 'key-equals'
  }
  if (/[\d.]/.test(text)) {
    return text === '0' ? 'key-wide' : ''
  }
  return '^÷×−+'.includes(text) ? 'key-command key-operator' : 'key-command'
}

function OutcomeText({ outcome }: { outcome: Outcome }) {
  switch (outcome.kind) {
    case 'none':
      return null
    case 'loading':
      return <span className="loading">Calculating…</span>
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
