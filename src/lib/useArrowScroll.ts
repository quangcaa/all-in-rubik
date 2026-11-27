import { useEffect, useState } from 'react'

// Direct, constant-speed input scrolling: no easing or motion after release,
// including when reduced motion is preferred.
export function createArrowScroller(getViewport: () => HTMLElement | null) {
  let frame: number | null = null
  let direction: -1 | 1 = 1
  let previousTime = 0

  const stop = () => {
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
  }

  const step = (amount: number) => {
    const viewport = getViewport()
    if (!viewport) return false
    const maximum = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
    viewport.scrollTop = Math.max(0, Math.min(maximum, viewport.scrollTop + amount))
    return amount < 0 ? viewport.scrollTop > 0 : viewport.scrollTop < maximum
  }

  const tick = (time: number) => {
    frame = null
    // RAF timestamps can precede the performance.now() sampled during input.
    // Wait for a positive delta, and cap background-tab jumps.
    const elapsed = Math.min(time - previousTime, 50)
    previousTime = time
    if (elapsed <= 0 || step(direction * 240 * elapsed / 1000)) frame = requestAnimationFrame(tick)
  }

  const start = (nextDirection: -1 | 1) => {
    if (frame !== null && direction === nextDirection) return
    stop()
    direction = nextDirection
    previousTime = performance.now()
    frame = requestAnimationFrame(tick)
  }

  return { start, stop, step }
}

export function useArrowScroll(getViewport: () => HTMLElement | null) {
  const [scroller] = useState(() => createArrowScroller(getViewport))
  useEffect(() => scroller.stop, [scroller])
  return scroller
}
