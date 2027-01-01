import type { CSSProperties } from 'react'
import { formatResult } from './formatResult.ts'

/** How wide a gap is, next to a digit. */
const GAP = 0.3

/** Shows gaps between thousands and a raised exponent. Both are only a style, so copied text is plain. */
export function Answer({ value }: { value: number }) {
  const text = formatResult(value)
  const [number, exponent] = text.split('^')
  const [whole, fraction] = number.split('.')
  const groups = whole.split(/\B(?=(?:\d{3})+$)/)
  const length = text.length + GAP * (groups.length - 1)
  return (
    <span className="result" style={{ '--length': length } as CSSProperties}>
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
