import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createArrowScroller } from './useArrowScroll'

describe('arrow scrolling', () => {
  let frames: Map<number, FrameRequestCallback>
  let nextId: number
  let viewport: HTMLElement
  const advance = (time: number) => {
    const pending = [...frames.values()]
    frames.clear()
    pending.forEach((callback) => callback(time))
  }

  beforeEach(() => {
    frames = new Map()
    nextId = 0
    viewport = { scrollTop: 100, scrollHeight: 1000, clientHeight: 200 } as HTMLElement
    vi.spyOn(performance, 'now').mockReturnValue(0)
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++nextId, callback)
      return nextId
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  })
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

  it('uses small elapsed-time increments rather than immediate or item-sized jumps', () => {
    const scrolling = createArrowScroller(() => viewport)
    scrolling.start(1)
    expect(viewport.scrollTop).toBe(100)
    advance(10)
    expect(viewport.scrollTop).toBeCloseTo(102.4)
    advance(25)
    expect(viewport.scrollTop).toBeCloseTo(106)
    scrolling.start(1)
    expect(frames.size).toBe(1)
    advance(50)
    expect(viewport.scrollTop).toBeCloseTo(112)
  })

  it.each([-1, 1] as const)('does not reverse or stop when the first frame predates start, direction %i', (direction) => {
    viewport.scrollTop = direction === 1 ? 0 : 800
    vi.spyOn(performance, 'now').mockReturnValue(100)
    const scrolling = createArrowScroller(() => viewport)
    scrolling.start(direction)
    advance(95)
    expect(viewport.scrollTop).toBe(direction === 1 ? 0 : 800)
    expect(frames.size).toBe(1)
    advance(115)
    expect(viewport.scrollTop).toBeCloseTo(direction === 1 ? 4.8 : 795.2)
  })

  it('moves the same distance at different refresh rates', () => {
    const run = (times: number[]) => {
      viewport.scrollTop = 100
      const scrolling = createArrowScroller(() => viewport)
      scrolling.start(-1)
      times.forEach(advance)
      scrolling.stop()
      return viewport.scrollTop
    }
    expect(run([10, 20, 30, 40, 50])).toBeCloseTo(run([25, 50]))
  })

  it('cancels on stop, can reverse direction and has no easing after release', () => {
    const scrolling = createArrowScroller(() => viewport)
    scrolling.start(1)
    scrolling.start(-1)
    expect(frames.size).toBe(1)
    advance(20)
    expect(viewport.scrollTop).toBeCloseTo(95.2)
    scrolling.stop()
    expect(frames.size).toBe(0)
    advance(40)
    expect(viewport.scrollTop).toBeCloseTo(95.2)
  })

  it.each([-1, 1] as const)('clamps and stops at the boundary for direction %i', (direction) => {
    viewport.scrollTop = direction === -1 ? 1 : 799
    const scrolling = createArrowScroller(() => viewport)
    scrolling.start(direction)
    advance(16)
    expect(viewport.scrollTop).toBe(direction === -1 ? 0 : 800)
    expect(frames.size).toBe(0)
  })

  it('stops when the viewport disappears and caps background-tab elapsed time', () => {
    const scrolling = createArrowScroller(() => viewport)
    scrolling.start(1)
    advance(10000)
    expect(viewport.scrollTop).toBe(112)
    const missing = createArrowScroller(() => null)
    scrolling.stop()
    missing.start(1)
    advance(10016)
    expect(frames.size).toBe(0)
  })
})
