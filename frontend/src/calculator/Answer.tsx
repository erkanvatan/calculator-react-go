import type { CSSProperties } from 'react'
import { formatResult } from './formatResult.ts'

/** How wide things are, next to a digit. */
const GAP = 0.3
const NARROW = 0.5
const RAISED = 0.6
const ABOUT = 0.9

/**
 * Shows gaps between thousands, a raised exponent, and a sign in front of a rounded answer.
 * All of it is only a style, so copied text is plain.
 */
export function Answer({ value }: { value: number }) {
  const { text, isRounded } = formatResult(value)
  const [number, exponent] = text.split('^')
  const [whole, fraction] = number.split('.')
  const groups = whole.split(/\B(?=(?:\d{3})+$)/)
  const narrow = number.match(/[ .]/g)?.length ?? 0
  const length =
    number.length -
    (1 - NARROW) * narrow +
    GAP * (groups.length - 1) +
    RAISED * (exponent?.length ?? 0) +
    (isRounded ? ABOUT : 0)
  return (
    <span
      className="result"
      style={{ '--length': length } as CSSProperties}
      onCopy={(event) => {
        event.preventDefault()
        // All of it, because a double click leaves out the minus. And other programs do not read a − in a number.
        event.clipboardData.setData('text/plain', text.replaceAll('−', '-'))
      }}
    >
      {isRounded && <span className="about" role="img" aria-label="about" />}
      {groups.map((group, index) => (
        <span key={index} className="group">
          {group}
        </span>
      ))}
      {fraction !== undefined && `.${fraction}`}
      {exponent !== undefined && (
        <>
          <span className="caret">^</span>
          <sup>{exponent}</sup>
        </>
      )}
    </span>
  )
}
