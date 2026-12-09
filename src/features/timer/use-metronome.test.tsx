// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMetronome } from './use-metronome'

const { resume, close, createGain, createOscillator, start, stop, disconnect } = vi.hoisted(() => ({
  resume: vi.fn(), close: vi.fn(), createGain: vi.fn(), createOscillator: vi.fn(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn(),
}))
let root: Root
let container: HTMLDivElement
let hook: ReturnType<typeof useMetronome>
let tick: number

beforeEach(async () => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  resume.mockResolvedValue(undefined)
  close.mockResolvedValue(undefined)
  createGain.mockImplementation(() => ({ connect: vi.fn(), disconnect, gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } }))
  createOscillator.mockImplementation(() => ({ start, stop, connect: vi.fn(), disconnect: vi.fn(), frequency: { value: 0 } }))
  tick = 0
  vi.stubGlobal('AudioContext', class {
    get currentTime() { return tick }
    destination = {}
    resume = resume
    close = close
    createGain = createGain
    createOscillator = createOscillator
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  function Harness() { hook = useMetronome(); return null }
  await act(async () => root.render(<Harness />))
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('schedules beats at the selected tempo and immediately silences queued audio on stop', async () => {
  await act(async () => hook.start(120))
  expect(hook.playingBpm).toBe(120)
  expect(start).toHaveBeenNthCalledWith(1, 0.01)
  tick = 0.43
  await act(async () => vi.advanceTimersByTime(25))
  expect(start).toHaveBeenNthCalledWith(2, 0.51)
  await act(async () => hook.stop())
  expect(disconnect).toHaveBeenCalledOnce()
  expect(close).toHaveBeenCalledOnce()
  expect(stop).toHaveBeenCalledTimes(4)
  expect(hook.playingBpm).toBeNull()
  tick = 5
  await act(async () => vi.advanceTimersByTime(1000))
  expect(start).toHaveBeenCalledTimes(2)
})

it.each(['stop', 'unmount'] as const)('cannot create beats after %s while audio is still resuming', async (action) => {
  let resolve!: () => void
  resume.mockImplementationOnce(() => new Promise<void>((done) => { resolve = done }))
  await act(async () => { void hook.start(90) })
  expect(hook.starting).toBe(true)
  if (action === 'stop') await act(async () => hook.stop())
  else await act(async () => { root.render(null) })
  await act(async () => resolve())
  expect(close).toHaveBeenCalledOnce()
  expect(createOscillator).not.toHaveBeenCalled()
})

it('cleans up a running metronome when the Timer unmounts', async () => {
  await act(async () => hook.start(90))
  await act(async () => { root.render(null) })
  expect(disconnect).toHaveBeenCalledOnce()
  expect(close).toHaveBeenCalledOnce()
  tick = 5
  await act(async () => vi.advanceTimersByTime(1000))
  expect(start).toHaveBeenCalledOnce()
})
