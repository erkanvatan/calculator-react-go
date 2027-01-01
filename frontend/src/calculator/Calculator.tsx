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
} from 'react'
import { flushSync } from 'react-dom'
import { ApiError, MathError } from '../api/client.ts'
import { cursorAt, ExpressionError, type Range } from '../expression/errors.ts'
import { closeBrackets, parse } from '../expression/parse.ts'
import { clean, leaveOperator, rangeToDelete, tidy } from '../expression/tidy.ts'
import { Answer } from './Answer.tsx'
import './calculator.css'
import { continueFrom } from './continueFrom.ts'
import { evaluate } from './evaluate.ts'
import { loadText, saveText } from './savedText.ts'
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
  action?: 'clear' | 'backspace' | 'undo' | 'submit' | 'lost'
  /** For screen readers, which may skip or misread a symbol. */
  name?: string
  /** What the key shows, if that is not its text. */
  face?: ReactNode
  /** Shows on hover, for keys that are not clear on their own. */
  hint?: string
}

/** The root key types all of this at once. */
const ROOT = '√('

const BACKSPACE: Key = {
  text: '⌫',
  name: 'Backspace',
  action: 'backspace',
  face: <Icon path="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" />,
}
const EQUALS: Key = { text: '=', name: 'Equals', action: 'submit' }
/**
 * Stands for something that cannot wait for the answer, like a paste or an arrow key. What comes after it
 * would go in the wrong place, and give a wrong answer.
 */
const LOST: Key = { text: '', action: 'lost' }

const KEYS: Key[] = [
  { text: 'C', name: 'Clear', action: 'clear', hint: 'Clear (Esc)' },
  { text: '(', name: 'Open bracket' },
  { text: ')', name: 'Close bracket' },
  BACKSPACE,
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
  EQUALS,
]

const NO_OUTCOME: Outcome = { kind: 'none' }

/** Also in the CSS, for the undo key. */
const SLOW_MS = 200

export function Calculator() {
  const { text, change, go, canUndo } = useUndo(loadText)
  const [outcome, setOutcome] = useState<Outcome>(NO_OUTCOME)
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  /** What people press while the calls run. */
  const waiting = useRef<Key[]>([])
  /** Where the app has just typed the bracket of a root. */
  const typedRoot = useRef<{ text: string; cursor: number }>(undefined)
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
      waiting.current.push(LOST)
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
    if (text.trim() === '') {
      focusInput()
      playWaitingKeys()
      return
    }
    const calls = new AbortController()
    setAttempt(attempt + 1)
    setOutcome({ kind: 'loading', calls })
    try {
      const closed = closeBrackets(text)
      const expression = parse(closed)
      change(closed)
      const value = await evaluate(expression, calls.signal)
      flushSync(() => setOutcome({ kind: 'result', value }))
      // The next key comes after the answer, even if the last edit was in the middle.
      select(cursorAt(closed.length))
    } catch (error) {
      waiting.current = []
      if (!calls.signal.aborted) {
        showError(error)
      }
      return
    }
    playWaitingKeys()
  }

  /** Does what people pressed during the calls. After another submit, the rest waits for that answer. */
  function playWaitingKeys() {
    for (let key = waiting.current.shift(); key !== undefined; key = waiting.current.shift()) {
      if (key.action === 'lost') {
        waiting.current = []
        return
      }
      latest.current(key)
      if (key.action === 'submit') {
        return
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
      waiting.current = []
      setOutcome(NO_OUTCOME)
      return
    }
    edit('')
  }

  function press(key: Key) {
    if (key.action === 'clear') {
      cancelOrClear()
    } else if (key.action === 'undo') {
      travel(-1)
    } else if (loading) {
      const last = waiting.current.at(-1)
      // Right after a submit, another one has nothing new to submit.
      if (key.action !== 'submit' || (last !== undefined && last.action !== 'submit')) {
        waiting.current.push(key)
      }
    } else if (key.action === 'submit') {
      void submit()
    } else if (key.action === 'backspace') {
      deleteAtCursor('back')
    } else {
      typeText(key.text)
    }
  }

  // Keys that waited run one after another, and each one needs the text that the last one left.
  const latest = useRef(press)
  useLayoutEffect(() => {
    latest.current = press
  })

  const holdBackspace = useHold(() => press(BACKSPACE))

  function deleteAtCursor(direction: 'back' | 'forward') {
    const field = input.current!
    if (field.selectionStart === field.selectionEnd) {
      const { start, end } = rangeToDelete(text, field.selectionStart, direction)
      if (start === end) {
        return
      }
      field.setSelectionRange(start, end)
    }
    replaceSelection('')
  }

  function typeText(added: string) {
    const { selectionStart, selectionEnd } = input.current!
    const root = typedRoot.current
    if (
      added === '(' &&
      root?.text === text &&
      root.cursor === selectionStart &&
      selectionStart === selectionEnd
    ) {
      // For people who type "sqrt(" in full.
      typedRoot.current = undefined
    } else if (!typeAfterAnswer(added)) {
      replaceSelection(added)
    }
  }

  /** Types at the cursor if nothing is selected. */
  function replaceSelection(added: string) {
    const { selectionStart, selectionEnd } = input.current!
    const start = leaveOperator(text, selectionStart)
    const end = leaveOperator(text, selectionEnd)
    enter(text.slice(0, start) + added + text.slice(end), start + added.length)
  }

  function enter(typed: string, cursor: number) {
    const tidied = tidy(typed, cursor)
    // React moves the cursor to the end when it changes the field, so wait for that, then move it.
    flushSync(() => edit(tidied.text))
    select(cursorAt(tidied.cursor))
    typedRoot.current = tidied.completesRoot ? tidied : undefined
  }

  /** For the changes that a script cannot stop or does not make itself, like deleting a whole word. */
  function type({ target }: ChangeEvent<HTMLTextAreaElement>) {
    let before = target.value.slice(0, target.selectionStart)
    let after = target.value.slice(target.selectionStart)
    if (target.value.length < text.length) {
      // The spaces of a deleted operator go too.
      before = before.trimEnd()
      after = after.trimStart()
      if (tidy(before + after, before.length).text === text) {
        // Only a space went, and it would come right back. So delete what is in front of it.
        before = before.slice(0, -1).trimEnd()
      }
    }
    enter(before + after, before.length)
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
      enter(newText, newText.length)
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
      } else if (loading && key === 'backspace') {
        waiting.current.push(LOST)
      }
    } else if (event.key === '=' || (event.key === 'Enter' && !(focused instanceof HTMLButtonElement))) {
      event.preventDefault()
      press(EQUALS)
    } else if (loading && /^(Dead|Delete|Home|End|Arrow.*)$/.test(event.key)) {
      waiting.current.push(LOST)
    } else if (/^([^ ]|Backspace|Dead)$/.test(event.key)) {
      if (loading) {
        // The field is locked, so the browser types nothing.
        press(event.key === 'Backspace' ? BACKSPACE : { text: clean(event.key) })
      }
      if (focused !== input.current) {
        // The browser types into whatever has the focus once this returns. "Dead" is a key that waits
        // for the next letter, as ^ does on many keyboards.
        focusInput()
      }
    }
  })

  const onBeforeInput = useEffectEvent((event: InputEvent) => {
    // Undo can also come from a menu, or from shaking a phone.
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault()
      travel(event.inputType === 'historyUndo' ? -1 : 1)
      return
    }
    if (loading) {
      // Chrome sends this for a locked field too, and the keydown has already put the key in line.
      return
    }
    if (!event.cancelable) {
      // On many keyboards ^ waits for the next letter, and then the browser does not let anyone stop it.
      if (event.data) {
        typeAfterAnswer(clean(event.data), true)
      }
    } else if (event.inputType === 'deleteContentBackward') {
      event.preventDefault()
      deleteAtCursor('back')
    } else if (event.inputType === 'deleteContentForward') {
      event.preventDefault()
      deleteAtCursor('forward')
    } else if (event.data) {
      event.preventDefault()
      typeText(clean(event.data))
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

  useEffect(() => saveText(text), [text])

  const moveCursorToEnd = useEffectEvent(() => select(cursorAt(text.length)))
  // After a reload there is text from the start, and the browser puts the cursor in front of it.
  useLayoutEffect(() => moveCursorToEnd(), [])

  useLayoutEffect(() => markCutEdges(input.current!), [text])

  useEffect(() => {
    // The font can arrive after the first layout, and then the lines break in other places.
    // The test browser has no `fonts`.
    void document.fonts?.ready.then(() => {
      if (input.current && mirror.current) {
        scrollToSelection(input.current, mirror.current)
        markCutEdges(input.current)
      }
    })
  }, [])

  return (
    <main className="page">
      <form className="calculator" aria-busy={loading}>
        <div className="screen" onClick={focusUnlessSelecting}>
          <h1 className="title">Calculator</h1>
          <label className="visually-hidden" htmlFor="expression">
            Expression
          </label>
          <div
            className="field"
            style={{ '--length': lengthInDigits(text) } as CSSProperties}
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
              placeholder="Try (200 + 10%) × 2"
              value={text}
              onChange={type}
              onPaste={() => loading && waiting.current.push(LOST)}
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
              type="button"
              className={`key ${keyStyle(key)}`}
              aria-label={key.name}
              title={key.hint}
              // Not `disabled`, which would drop the focus of someone who tabs to the keys.
              aria-disabled={key.action === 'undo' && (loading || !canUndo)}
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

/** How wide the text is, next to a digit. A space is about half as wide. */
function lengthInDigits(text: string): number {
  const spaces = text.split(' ').length - 1
  return Math.max(1, text.length - spaces / 2)
}

/**
 * Chrome does this for real typing, but not for text or a selection that a script puts in.
 * A field does not tell where its lines are. The mirror has the same lines, and it does.
 */
function scrollToSelection(field: HTMLTextAreaElement, mirror: HTMLElement) {
  const text = mirror.firstChild
  // An empty field can be too tall as well, because of the example text in it.
  if (text === null || field.scrollHeight <= field.clientHeight) {
    return
  }
  const range = document.createRange()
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
      return <Loading />
    case 'error':
      return <span className="error">{outcome.message}</span>
    case 'result':
      return <Answer value={outcome.value} />
  }
}

/** Most answers are quick. Waiting first keeps this from flashing, and screen readers from reading it out. */
function Loading() {
  const [isSlow, setIsSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  return isSlow && <span className="loading">Calculating… Press C to stop.</span>
}

function Icon({ path }: { path: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}
