import { expect, test } from 'vitest'
import { tidy } from './tidy.ts'

/** Marks the cursor with a |. */
function tidyAtCursor(marked: string) {
  const cursor = marked.indexOf('|')
  const { text, cursor: end } = tidy(marked.replace('|', ''), cursor)
  return `${text.slice(0, end)}|${text.slice(end)}`
}

test.each([
  ['2+|', '2 + |'],
  ['2 + 3*|4', '2 + 3 × |4'],
  ['12|+3', '12| + 3'],
  ['(1)-√(4)%/5|', '(1) − √(4)% ÷ 5|'],
  // A minus sign stays with its number.
  ['-2|', '−2|'],
  ['2*-3|', '2 × −3|'],
  ['(-2)^-3|', '(−2)^−3|'],
  // A space between two numbers is a mistake that the parser must see.
  ['1 |', '1 |'],
  ['1  1 / 2|', '1 1 ÷ 2|'],
  ['sqrt|', '√(|'],
  ['2+SQRT|', '2 + √(|'],
  ['sqrt|(9)', '√|(9)'],
  ['sqrt 9|', '√9|'],
  ['5²|+1', '5^2| + 1'],
  ['1+\n2 =|', '1 + 2 |'],
  ['|', '|'],
])('turns %s into %s', (typed, want) => {
  expect(tidyAtCursor(typed)).toBe(want)
})
