import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react'

/** How long to hold before it repeats, and how fast it goes then. */
const HOLD_MS = 400
const REPEAT_MS = 80

/** Props for a button that does its action on a click, and again and again while it is held. */
export function useHold(action: () => void) {
  const [holding, setHolding] = useState(false)
  const repeated = useRef(false)
  const stop = () => setHolding(false)

  const repeatAction = useEffectEvent(() => {
    repeated.current = true
    action()
  })

  useEffect(() => {
    if (!holding) {
      return
    }
    let timer = setTimeout(function repeat() {
      repeatAction()
      timer = setTimeout(repeat, REPEAT_MS)
    }, HOLD_MS)
    // Letting go in another window does not reach the button.
    window.addEventListener('blur', stop)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('blur', stop)
    }
  }, [holding])

  return {
    onPointerDown(event: PointerEvent) {
      repeated.current = false
      // On a Mac, Ctrl and a click open a menu, and then letting go may never reach the button.
      setHolding(event.button === 0 && !event.ctrlKey)
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick(event: MouseEvent) {
      // Letting go after a long press is a click too, but its work is done. A keyboard click has no detail.
      if (!repeated.current || event.detail === 0) {
        action()
      }
    },
  }
}
