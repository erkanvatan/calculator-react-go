import { useRef, type MouseEvent, type ReactNode, type Ref } from 'react'
import { Icon } from './Icon.tsx'
import { KEYS } from './keys.tsx'

/** Opens with `showModal`, so the browser keeps the focus inside, closes it on Escape and puts the focus back. */
export function Help({ ref, onClose }: { ref: Ref<HTMLDialogElement>; onClose: () => void }) {
  const pressedOutside = useRef(false)

  /** The content fills the dialog, so what hits the dialog itself is outside. */
  const isOutside = (event: MouseEvent) => event.target === event.currentTarget

  return (
    <dialog
      ref={ref}
      className="help"
      aria-labelledby="help-title"
      onClose={onClose}
      onMouseDown={(event) => {
        pressedOutside.current = isOutside(event)
      }}
      onClick={(event) => {
        // Selecting text can end outside too, but it starts inside.
        if (pressedOutside.current && isOutside(event)) {
          event.currentTarget.close()
        }
      }}
    >
      <div className="help-content">
        <form method="dialog" className="help-header">
          <h2 id="help-title" className="title">
            Help
          </h2>
          <button className="key small-key" aria-label="Close">
            <Icon path="M6 6l12 12M18 6L6 18" />
          </button>
        </form>
        <section>
          <h3>On screen</h3>
          <dl>
            {KEYS.filter((key) => key.hint).map((key) => (
              <Row key={key.text} term={<Cap name={key.name}>{key.face ?? key.text}</Cap>}>
                {key.hint}
              </Row>
            ))}
            <Row term={<Cap name="About">≈</Cap>}>In front of an answer: it is rounded</Row>
          </dl>
          <p>Tap an answer to copy it.</p>
        </section>
        <section>
          <h3>On a keyboard</h3>
          <dl>
            <Row
              term={
                <>
                  <kbd>Enter</kbd> or <kbd>=</kbd>
                </>
              }
            >
              Get the answer
            </Row>
            <Row term={<kbd>Esc</kbd>}>The same as C</Row>
            <Row term={<kbd>Ctrl+C</kbd>}>Copy the answer</Row>
            <Row term={<kbd>Ctrl+Z</kbd>}>Undo</Row>
            <Row term={<kbd>Ctrl+Y</kbd>}>Redo</Row>
            <Row
              term={
                <>
                  <kbd>*</kbd> and <kbd>/</kbd>
                </>
              }
            >
              Type × and ÷
            </Row>
            <Row term={<kbd>sqrt</kbd>}>Types √(</Row>
          </dl>
          <p>On a Mac, copy is Cmd+C, undo is Cmd+Z and redo is Cmd+Shift+Z.</p>
        </section>
      </div>
    </dialog>
  )
}

function Row({ term, children }: { term: ReactNode; children: ReactNode }) {
  return (
    <>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </>
  )
}

/** Looks like the key on screen. */
function Cap({ name, children }: { name?: string; children: ReactNode }) {
  return (
    <span className="cap" role="img" aria-label={name}>
      {children}
    </span>
  )
}
