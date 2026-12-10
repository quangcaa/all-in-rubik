// @vitest-environment happy-dom
import { act, Profiler, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClockSource } from './clock'
import { TimerDisplay } from './TimerDisplay'

const defaults: ComponentProps<typeof TimerDisplay> = {
  phase: 'idle', elapsed: 4567, inspectionLeft: 12000,
  inspectionState: 'none', precision: 2, runningDisplay: 'full',
  inInspection: false, lastResult: { time: 12340, penalty: '+2' },
}
const render = (props: Partial<typeof defaults> = {}) => renderToStaticMarkup(<TimerDisplay {...defaults} {...props} />)
const text = (props: Partial<typeof defaults> = {}) => render(props).replace(/<[^>]+>/g, '')

describe('timer display preferences', () => {
  it('keeps the last result and its penalty by default', () => {
    expect(text()).toBe('14.34+')
    expect(text({ lastResult: { time: 12340, penalty: 'DNF' } })).toBe('DNF')
  })
  it.each(['idle', 'stopped'] as const)('zeros only the %s display without changing the result', (phase) => {
    const lastResult = { time: 12340, penalty: '+2' as const }
    expect(text({ phase, lastResult, zeroOutAfterSolve: true })).toBe('0.00')
    expect(lastResult).toEqual({ time: 12340, penalty: '+2' })
  })
  it('does not zero a running timer or inspection', () => {
    expect(text({ phase: 'running', zeroOutAfterSolve: true })).toBe('4.56')
    expect(text({ phase: 'inspecting', zeroOutAfterSolve: true })).toBe('12')
    expect(text({ phase: 'inspecting', inspectionState: '+2', zeroOutAfterSolve: true })).toBe('+2')
  })
  it('retains running display choices and millisecond precision', () => {
    expect(text({ phase: 'running', precision: 3 })).toBe('4.567')
    expect(text({ phase: 'running', runningDisplay: 'seconds' })).toBe('4')
    expect(text({ phase: 'running', runningDisplay: 'hidden' })).toBe('Solving')
  })
  it('passes the selected scale to the actual display and preview', () => {
    expect(render({ timerSize: 140 })).toContain('--timer-scale:1.4')
    expect(render({ timerSize: 60, containerSized: true })).toContain('--timer-scale:0.6')
    expect(render({ containerSized: true })).toContain('font-size:clamp(')
  })
  it('keeps minutes and hours readable with a separate fractional readout', () => {
    expect(text({ phase: 'running', elapsed: 61234, precision: 3 })).toBe('1:01.234')
    expect(text({ phase: 'running', elapsed: 3661234, precision: 3 })).toBe('1:01:01.234')
    expect(render({ phase: 'running', elapsed: 61234, precision: 3 }))
      .toContain('<span>1:01</span><span class="timer-fraction">.234</span>')
  })
  it('preserves hold, ready, and inspection warning colors', () => {
    expect(render({ phase: 'holding' })).toContain('text-rose-500')
    expect(render({ phase: 'ready' })).toContain('text-emerald-500')
    expect(render({ phase: 'inspecting', inspectionLeft: 6000 })).toContain('text-amber-500')
    expect(render({ phase: 'inspecting', inspectionLeft: 4000 })).toContain('text-rose-500')
  })
  it('keeps status labels as plain text rather than fractional digits', () => {
    expect(render({ lastResult: { time: 12340, penalty: 'DNF' } })).not.toContain('timer-fraction')
    expect(render({ phase: 'running', runningDisplay: 'hidden' })).not.toContain('timer-fraction')
  })
})

describe('timer display clock updates', () => {
  let root: Root
  let container: HTMLDivElement
  let clock: ClockSource
  const onRender = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    root = createRoot(container)
    clock = new ClockSource()
    onRender.mockClear()
  })

  afterEach(async () => {
    await act(async () => { root.unmount() })
    vi.unstubAllGlobals()
  })

  async function mount(props: Partial<typeof defaults>) {
    await act(async () => {
      root.render(<Profiler id="timer" onRender={onRender}><TimerDisplay {...defaults} clock={clock} {...props} /></Profiler>)
    })
  }

  async function tick(elapsed: number) {
    await act(async () => { clock.set(elapsed) })
  }

  it('only subscribes while running with a visible time', async () => {
    const originalSubscribe = clock.subscribe
    const unsubscribe = vi.fn()
    const subscribe = vi.spyOn(clock, 'subscribe').mockImplementation((listener) => {
      const removeListener = originalSubscribe(listener)
      return () => { removeListener(); unsubscribe() }
    })

    await mount({ phase: 'idle' })
    await tick(1234)
    expect(subscribe).not.toHaveBeenCalled()
    expect(onRender).toHaveBeenCalledTimes(1)
    expect(container.textContent).toBe('14.34+')

    await mount({ phase: 'running', runningDisplay: 'full' })
    expect(subscribe).toHaveBeenCalledTimes(1)
    expect(container.textContent).toBe('1.23')

    await mount({ phase: 'running', runningDisplay: 'hidden' })
    expect(unsubscribe).toHaveBeenCalledTimes(1)
    await tick(2345)
    expect(onRender).toHaveBeenCalledTimes(3)
    expect(container.textContent).toBe('Solving')

    await mount({ phase: 'running', runningDisplay: 'full' })
    expect(subscribe).toHaveBeenCalledTimes(2)
    expect(container.textContent).toBe('2.34')

    await mount({ phase: 'stopped' })
    expect(unsubscribe).toHaveBeenCalledTimes(2)
    await tick(3456)
    expect(onRender).toHaveBeenCalledTimes(5)
    expect(container.textContent).toBe('14.34+')
  })

  it('renders only at whole-second boundaries in seconds mode and follows ticks in full mode', async () => {
    clock.set(998)
    await mount({ phase: 'running', runningDisplay: 'seconds' })
    expect(container.textContent).toBe('0')

    await tick(999)
    expect(onRender).toHaveBeenCalledTimes(1)
    await tick(1000)
    expect(onRender).toHaveBeenCalledTimes(2)
    expect(container.textContent).toBe('1')
    await tick(1999)
    expect(onRender).toHaveBeenCalledTimes(2)
    expect(container.textContent).toBe('1')

    await mount({ phase: 'running', runningDisplay: 'full', precision: 3 })
    expect(container.textContent).toBe('1.999')
    await tick(2000)
    expect(container.textContent).toBe('2.000')
    await tick(2001)
    expect(onRender).toHaveBeenCalledTimes(5)
    expect(container.textContent).toBe('2.001')
  })
})
