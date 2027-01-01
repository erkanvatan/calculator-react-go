import type { ReactNode } from 'react'
import { Icon } from './Icon.tsx'

export type Key = {
  /** What the key types, unless it has an action. */
  text: string
  action?: 'clear' | 'backspace' | 'undo' | 'submit' | 'lost'
  /** For screen readers, which may skip or misread a symbol. */
  name?: string
  /** What the key shows, if that is not its text. */
  face?: ReactNode
  /** Shows on hover and in the help, for keys that are not clear on their own. */
  hint?: string
}

/** The root key types all of this at once. */
export const ROOT = '√('

export const BACKSPACE: Key = {
  text: '⌫',
  name: 'Backspace',
  action: 'backspace',
  face: <Icon path="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" />,
  hint: 'Backspace: hold it to keep deleting',
}
export const EQUALS: Key = { text: '=', name: 'Equals', action: 'submit' }
/**
 * Stands for something that cannot wait for the answer, like a paste or an arrow key. What comes after it
 * would go in the wrong place, and give a wrong answer.
 */
export const LOST: Key = { text: '', action: 'lost' }

export const KEYS: Key[] = [
  { text: 'C', name: 'Clear', action: 'clear', hint: 'Clear, or stop a slow calculation (Esc)' },
  { text: '(', name: 'Open bracket', hint: 'Brackets go first: (2 + 3) × 4 = 20' },
  { text: ')', name: 'Close bracket', hint: 'You can leave it out at the end' },
  BACKSPACE,
  {
    text: ROOT,
    name: 'Square root',
    // The font has no root sign.
    face: <Icon path="M4 13l3-2 4 8 4-14h6" />,
    hint: 'Square root, or type sqrt: √(9) = 3',
  },
  {
    text: '^',
    name: 'Power',
    face: <span className="raised-sign">^</span>,
    hint: 'Power: 2^3 = 8',
  },
  { text: '%', name: 'Percent', hint: 'Percent: 50% = 0.5, and 200 + 10% = 220' },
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
    hint: 'Undo the last change (Ctrl+Z)',
  },
  { text: '0' },
  { text: '.', name: 'Decimal point' },
  EQUALS,
]
