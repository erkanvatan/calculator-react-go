import { useState } from 'react'

/**
 * Text that remembers every change. The browser cannot undo what a script writes into a field,
 * and here a script writes most of it.
 */
export function useUndo(firstText: () => string) {
  const [{ texts, index }, setHistory] = useState(() => ({ texts: [firstText()], index: 0 }))
  const text = texts[index]

  function change(newText: string) {
    if (newText !== text) {
      setHistory({ texts: [...texts.slice(0, index + 1), newText], index: index + 1 })
    }
  }

  /** Goes one change back (-1) or forward (1). Returns the text there, or undefined if there is none. */
  function go(step: -1 | 1): string | undefined {
    const newText = texts[index + step]
    if (newText !== undefined) {
      setHistory({ texts, index: index + step })
    }
    return newText
  }

  return { text, change, go, canUndo: index > 0 }
}

/** Where the cursor goes after a change from one text to the other: behind what is new. */
export function endOfChange(from: string, to: string): number {
  const most = Math.min(from.length, to.length)
  let before = 0
  while (before < most && from[before] === to[before]) {
    before++
  }
  // Counts from the start first: of the two zeros in 100, the one that came or went is the last.
  let after = 0
  while (after < most - before && from.at(-1 - after) === to.at(-1 - after)) {
    after++
  }
  return to.length - after
}
