import {
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { ApiError } from '../api/client.ts'
import { ExpressionError } from '../expression/errors.ts'
import { parse } from '../expression/parse.ts'
import './calculator.css'
import { evaluate } from './evaluate.ts'
import { formatResult } from './formatResult.ts'

type Outcome =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'result'; text: string }
  | { kind: 'error'; message: string }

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
  { text: '÷', name: 'Divide' },
  { text: '7' },
  { text: '8' },
  { text: '9' },
  { text: '×', name: 'Multiply' },
  { text: '4' },
  { text: '5' },
  { text: '6' },
  { text: '-', name: 'Subtract', face: '−' },
  { text: '1' },
  { text: '2' },
  { text: '3' },
  { text: '+', name: 'Add' },
  { text: '0' },
  { text: '.', name: 'Decimal point' },
  { text: '⌫', name: 'Backspace', action: 'backspace', face: <BackspaceIcon /> },
  { text: '=', name: 'Equals', action: 'submit' },
]

export function Calculator() {
  const [text, setText] = useState('')
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'none' })
  const input = useRef<HTMLInputElement>(null)
  const loading = outcome.kind === 'loading'

  /** Drops the old outcome too, so an answer never sits under a different expression. */
  function edit(newText: string) {
    setText(newText)
    setOutcome({ kind: 'none' })
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (loading) {
      return
    }
    setOutcome({ kind: 'loading' })
    try {
      const answer = await evaluate(parse(text))
      setOutcome({ kind: 'result', text: formatResult(answer) })
    } catch (error) {
      const isForUser = error instanceof ExpressionError || error instanceof ApiError
      setOutcome({ kind: 'error', message: isForUser ? error.message : 'Something went wrong' })
    }
  }

  function press(key: Key) {
    if (loading) {
      return
    }
    if (key.action === undefined) {
      replaceSelection(key.text)
    } else if (key.action === 'backspace') {
      backspace()
    } else if (key.action === 'clear') {
      edit('')
    }
  }

  function backspace() {
    const field = input.current!
    const start = field.selectionStart!
    if (start === field.selectionEnd) {
      field.setSelectionRange(Math.max(0, start - 1), start)
    }
    replaceSelection('')
  }

  /** Types at the cursor if nothing is selected. */
  function replaceSelection(newText: string) {
    const field = input.current!
    const start = field.selectionStart!
    editAtCursor(
      text.slice(0, start) + newText + text.slice(field.selectionEnd!),
      start + newText.length,
    )
  }

  function editAtCursor(newText: string, cursor: number) {
    const field = input.current!
    // React moves the cursor to the end when it changes the field, so wait for that, then move it.
    flushSync(() => edit(newText))
    field.setSelectionRange(cursor, cursor)
    scrollToCursor(field)
  }

  /** Shows typed and pasted operators the way the keys do. */
  function type({ target }: ChangeEvent<HTMLInputElement>) {
    const newText = target.value.replaceAll('*', '×').replaceAll('/', '÷')
    if (newText === target.value) {
      edit(newText)
    } else {
      editAtCursor(newText, target.selectionStart!)
    }
  }

  /** Lets people switch between tapping and typing. */
  function keepFocusInInput(event: MouseEvent) {
    event.preventDefault()
    input.current!.focus({ preventScroll: true })
  }

  function clearOnEscape(event: KeyboardEvent) {
    if (event.key === 'Escape' && !loading) {
      edit('')
    }
  }

  return (
    <main className="page">
      <form className="calculator" onSubmit={submit} onKeyDown={clearOnEscape} aria-busy={loading}>
        <div className="screen">
          <h1 className="title">Calculator</h1>
          <label className="visually-hidden" htmlFor="expression">
            Expression
          </label>
          <input
            ref={input}
            id="expression"
            className="expression"
            placeholder="Type or tap a sum"
            value={text}
            onChange={type}
            readOnly={loading}
            // The keypad is the phone keyboard.
            inputMode="none"
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
          <output className="outcome" htmlFor="expression">
            <OutcomeText outcome={outcome} />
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
              aria-disabled={loading}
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

/** Chrome does this for real typing, but not for text that a script puts in. */
function scrollToCursor(field: HTMLInputElement) {
  if (field.scrollWidth <= field.clientWidth) {
    return
  }
  const canvas = document.createElement('canvas').getContext('2d')!
  canvas.font = getComputedStyle(field).font
  const cursor = canvas.measureText(field.value.slice(0, field.selectionStart!)).width
  field.scrollLeft = Math.min(cursor, Math.max(field.scrollLeft, cursor - field.clientWidth))
}

function keyStyle({ text, action }: Key): string {
  if (action === 'submit') {
    return 'key-equals'
  }
  return /[\d.]/.test(text) ? '' : 'key-command'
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
      return (
        <span className="result" style={{ '--length': outcome.text.length } as CSSProperties}>
          {outcome.text}
        </span>
      )
  }
}

function BackspaceIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" />
    </svg>
  )
}
