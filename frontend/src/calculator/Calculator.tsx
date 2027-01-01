import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { ApiError, MathError } from '../api/client.ts'
import { cursorAt, ExpressionError, type Range } from '../expression/errors.ts'
import { closeBrackets, parse } from '../expression/parse.ts'
import { toKeySymbols } from '../expression/symbols.ts'
import { clean, leaveOperator, rangeToDelete, startOfReplaced, tidy } from '../expression/tidy.ts'
import { Answer } from './Answer.tsx'
import './calculator.css'
import { continueFrom, rootOf } from './continueFrom.ts'
import { evaluate } from './evaluate.ts'
import { toPlainText } from './formatResult.ts'
import { Help } from './Help.tsx'
import { BACKSPACE, EQUALS, KEYS, LOST, ROOT, type Key } from './keys.tsx'
import { loadText, saveText } from './savedText.ts'
import { useHold } from './useHold.ts'
import { endOfChange, useUndo } from './useUndo.ts'

type Outcome =
  | { kind: 'none' }
  | { kind: 'loading'; calls: AbortController; waitingText: string }
  | { kind: 'result'; value: number; copies: number }
  | { kind: 'error'; message: string; inExpression: boolean }

const NO_OUTCOME: Outcome = { kind: 'none' }

/** Also in the CSS, for the undo key. */
const SLOW_MS = 200

/** More would need a third line on the smallest phones, and push the keys down. */
const MAX_WAITING_SHOWN = 10

const EXAMPLE = 'Try (200 + 10%) × 2'

export function Calculator() {
  const { text, change, go, canUndo } = useUndo(loadText)
  const [outcome, setOutcome] = useState<Outcome>(NO_OUTCOME)
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  /** The selection to put back when the help closes. */
  const behindHelp = useRef<Range>(cursorAt(0))
  const answerArea = useRef<HTMLOutputElement>(null)
  const [spoken, setSpoken] = useState({ text: '', count: 0 })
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
  function travel(step: -1 | 1): string | undefined {
    if (loading) {
      wait(LOST)
      return undefined
    }
    const newText = flushSync(() => {
      const restored = go(step)
      if (restored !== undefined) {
        setOutcome(NO_OUTCOME)
      }
      return restored
    })
    if (newText === undefined) {
      return undefined
    }
    select(cursorAt(endOfChange(text, newText)))
    return newText || 'Empty'
  }

  async function submit() {
    if (text.trim() === '') {
      focusInput()
      playWaitingKeys()
      return
    }
    const calls = new AbortController()
    setAttempt(attempt + 1)
    setOutcome({ kind: 'loading', calls, waitingText: textOf(waiting.current) })
    try {
      const closed = closeBrackets(text)
      const expression = parse(closed)
      change(closed)
      const value = await evaluate(expression, calls.signal)
      flushSync(() => setOutcome({ kind: 'result', value, copies: 0 }))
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

  /** Keeps a key until the answer is there, and shows it, so it does not look lost. */
  function wait(key: Key) {
    if (waiting.current.at(-1) === LOST) {
      return
    }
    waiting.current.push(key)
    const waitingText = textOf(waiting.current)
    setOutcome((now) => (now.kind === 'loading' ? { ...now, waitingText } : now))
  }

  /** Does what people pressed during the calls. After another submit, the rest waits for that answer. */
  function playWaitingKeys() {
    for (let key = waiting.current.shift(); key !== undefined; key = waiting.current.shift()) {
      if (key.action === 'lost') {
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
  function cancelOrClear(): string {
    if (outcome.kind === 'loading') {
      outcome.calls.abort()
      waiting.current = []
      setOutcome(NO_OUTCOME)
      return 'Stopped'
    }
    edit('')
    return 'Cleared'
  }

  /** Returns what it did, in words, unless that shows up as an outcome. */
  function press(key: Key): string | undefined {
    if (key.action === 'clear') {
      return cancelOrClear()
    }
    if (key.action === 'undo') {
      return travel(-1)
    }
    if (loading) {
      const last = waiting.current.at(-1)
      // Right after a submit, another one has nothing new to submit.
      if (key.action !== 'submit' || (last !== undefined && last.action !== 'submit')) {
        wait(key)
      }
    } else if (key.action === 'submit') {
      void submit()
    } else if (key.action === 'backspace') {
      return deleteAtCursor('back')
    } else {
      typeText(key.text)
      return key.name ?? key.text
    }
    return undefined
  }

  // Keys that waited run one after another, and each one needs the text that the last one left.
  const latest = useRef(press)
  useLayoutEffect(() => {
    latest.current = press
  })

  /**
   * A screen reader says nothing when a script changes the field, so this says what happened.
   * The answer and the errors have their own place for that.
   */
  function say(done: string | undefined) {
    if (done !== undefined) {
      setSpoken(({ count }) => ({ text: done, count: count + 1 }))
    }
  }

  function pressOnScreen(key: Key) {
    say(press(key))
  }

  function showCopied() {
    setOutcome((now) => (now.kind === 'result' ? { ...now, copies: now.copies + 1 } : now))
    say('Copied')
  }

  async function copyByClick(value: number) {
    // Someone who selects a part copies it with their own menu or keys.
    if (!getSelection()?.isCollapsed) {
      return
    }
    try {
      await navigator.clipboard.writeText(toPlainText(value))
      showCopied()
    } catch {
      // Browsers only allow this on https and localhost. Selected, it is one step away from a copy.
      // The field has to let go of the focus, or typing afterwards does nothing.
      input.current!.blur()
      getSelection()?.selectAllChildren(answerArea.current!)
    }
  }

  /**
   * Copies the answer if nothing is selected, where the browser would copy nothing. If a part of the answer is
   * selected, it copies all of it, because a double click leaves out the minus.
   */
  const onCopy = useEffectEvent((event: ClipboardEvent) => {
    if (outcome.kind !== 'result' || help.current!.open) {
      return
    }
    const { selectionStart, selectionEnd } = input.current!
    const isNothingSelected = selectionStart === selectionEnd && getSelection()?.isCollapsed
    if (isNothingSelected || answerArea.current!.contains(event.target as Node)) {
      event.preventDefault()
      event.clipboardData?.setData('text/plain', toPlainText(outcome.value))
      showCopied()
    }
  })

  const holdBackspace = useHold(() => pressOnScreen(BACKSPACE))

  function deleteAtCursor(direction: 'back' | 'forward'): string | undefined {
    const field = input.current!
    if (field.selectionStart === field.selectionEnd) {
      const { start, end } = rangeToDelete(text, field.selectionStart, direction)
      if (start === end) {
        return undefined
      }
      field.setSelectionRange(start, end)
    }
    const deleted = text.slice(field.selectionStart, field.selectionEnd).trim()
    replaceSelection('')
    return `Deleted: ${KEYS.find((key) => key.text === deleted)?.name ?? deleted}`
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
    const start = startOfReplaced(text, leaveOperator(text, selectionStart), added)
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
    if (added === ROOT) {
      const root = rootOf(text, outcome.value)
      enter(root, root.length)
    } else if (added.trim() !== '') {
      // A space alone does not say yet whether to carry on or to start again.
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
    // An answer can arrive while the help is open.
    behindHelp.current = { start, end }
    scrollToSelection(field, mirror.current!)
  }

  function openHelp() {
    const { selectionStart, selectionEnd } = input.current!
    behindHelp.current = { start: selectionStart, end: selectionEnd }
    help.current!.showModal()
  }

  /** A click in the help takes the cursor out of the field. The browser only brings back the focus, so typing does nothing. */
  function closeHelp() {
    focusInput()
    select(behindHelp.current)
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
    if (help.current!.open) {
      return
    }
    const focused = document.activeElement
    if (event.key === 'Escape') {
      // A key held to close the help goes on after it is closed.
      if (!event.repeat) {
        say(cancelOrClear())
      }
    } else if (event.ctrlKey || event.metaKey || event.altKey) {
      const key = event.key.toLowerCase()
      const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey)
      if ((key === 'z' || isRedo) && !event.altKey) {
        event.preventDefault()
        say(travel(isRedo ? 1 : -1))
      } else if (loading && key === 'backspace') {
        wait(LOST)
      }
    } else if ((loading || event.repeat) && event.key.toLowerCase() === 'c') {
      // The loading text says to press C, and on a keyboard that is the letter. The stop unlocks the field, so
      // without this the browser types the letter there, and a held key types even more.
      event.preventDefault()
      if (loading) {
        say(cancelOrClear())
      }
    } else if (event.key === '=' || (event.key === 'Enter' && !(focused instanceof HTMLButtonElement))) {
      event.preventDefault()
      press(EQUALS)
    } else if (loading && /^(Dead|Delete|Home|End|Arrow.*)$/.test(event.key)) {
      wait(LOST)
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
    if (help.current!.open) {
      // Only an undo gets here then, because it does not need the focus.
      event.preventDefault()
      return
    }
    // Undo can also come from a menu, or from shaking a phone.
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault()
      say(travel(event.inputType === 'historyUndo' ? -1 : 1))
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
    document.addEventListener('copy', onCopy)
    // Not the React prop, which is a different event: it does not see every paste.
    field.addEventListener('beforeinput', onBeforeInput)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('copy', onCopy)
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
          <button
            type="button"
            className="key small-key help-button"
            aria-label="Help"
            aria-haspopup="dialog"
            title="Help"
            onMouseDown={keepFocusInInput}
            onClick={openHelp}
          >
            ?
          </button>
          <label className="visually-hidden" htmlFor="expression">
            Expression
          </label>
          <div
            className="field"
            style={{ '--length': lengthInDigits(text || EXAMPLE) } as CSSProperties}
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
              placeholder={EXAMPLE}
              value={text}
              onChange={type}
              onPaste={() => loading && wait(LOST)}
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
          <div className="outcome-area">
            <output ref={answerArea} id="outcome" className="outcome" htmlFor="expression">
              {/* A new key each time, so the same error twice is shown and announced twice. */}
              <OutcomeText key={attempt} outcome={outcome} onCopy={copyByClick} />
            </output>
            {outcome.kind === 'result' && outcome.copies > 0 && (
              // Announced below. A new key each time shows it again.
              <span key={outcome.copies} className="copied" aria-hidden="true">
                Copied
              </span>
            )}
          </div>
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
              onClick={() => pressOnScreen(key)}
              {...(key.action === 'backspace' && holdBackspace)}
            >
              {key.face ?? key.text}
            </button>
          ))}
        </div>
        <div className="visually-hidden" aria-live="polite">
          {/* A new key each time, so the same digit twice is announced twice. */}
          <span key={spoken.count}>{spoken.text}</span>
        </div>
      </form>
      <Help ref={help} onClose={closeHelp} />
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

function OutcomeText({ outcome, onCopy }: { outcome: Outcome; onCopy: (value: number) => void }) {
  switch (outcome.kind) {
    case 'none':
      return null
    case 'loading':
      return <Loading waitingText={outcome.waitingText} />
    case 'error':
      return <span className="error">{outcome.message}</span>
    case 'result':
      return <Answer value={outcome.value} onClick={() => onCopy(outcome.value)} />
  }
}

/** Most answers are quick. Waiting first keeps this from flashing, and screen readers from reading it out. */
function Loading({ waitingText }: { waitingText: string }) {
  const [isSlow, setIsSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  const next = waitingText && ` Then "${waitingText}".`
  return isSlow && <span className="loading">Calculating…{next} Press C to stop.</span>
}

/** The last of the keys that will be played back. */
function textOf(waiting: Key[]): string {
  const text = toKeySymbols(waiting.map((key) => key.text).join(''))
  return text.length > MAX_WAITING_SHOWN ? `…${text.slice(-MAX_WAITING_SHOWN)}` : text
}
