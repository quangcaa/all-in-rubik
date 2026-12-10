// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import type { KPattern } from 'cubing/kpuzzle'
import type { EventId } from '@rubik/shared/lib/events'
import { scrambledPattern, useSmartCube, type SmartMove } from '../bluetooth/smartCube'
import type { HardwareTimerEvent } from './hardware-timer-state'
import TimerPage from './TimerPage'

const { state, put, get, transaction, generate } = vi.hoisted(() => ({
  state: { event: '333' as EventId }, put: vi.fn(), get: vi.fn(), generate: vi.fn(),
  transaction: vi.fn(async (_mode, _sessions, _solves, action: () => Promise<void>) => action()),
}))
vi.mock('./useCurrentSession', () => ({ useCurrentSession: () => {
  const session = { id: 'practice', name: 'Practice', event: state.event }
  return { session, sessions: [session], solves: [], times: [], setCurrent: vi.fn() }
} }))
vi.mock('./ScramblePreview', () => ({ ScramblePreview: () => null }))
vi.mock('./scramble', () => ({
  nextScramble: async (event: EventId) => event === 'other' ? '' : event === '222' ? 'U F2' : "R U R' F2",
  generateScramble: generate,
}))
vi.mock('../../db/db', () => ({ db: { transaction, sessions: { get }, solves: { put } }, uid: () => 'solve-id' }))
let hardwareEvent: (event: HardwareTimerEvent) => void
vi.mock('./hardware-timer-connection', () => {
  const connect = async (emit: typeof hardwareEvent) => {
    hardwareEvent = emit
    return { disconnect: async () => {} }
  }
  return {
    connectStackmat: (_device: string, emit: typeof hardwareEvent) => connect(emit),
    connectBluetoothTimer: connect,
  }
})

let smartMove: ((move: SmartMove, pattern: KPattern) => void) | undefined
vi.mock('../bluetooth/smartCube', async (importOriginal) => ({
  ...await importOriginal<typeof import('../bluetooth/smartCube')>(),
  onSmartMove: (listener: NonNullable<typeof smartMove>) => {
    smartMove = listener
    return () => { smartMove = undefined }
  },
}))

let root: Root
let container: HTMLDivElement
const button = (label: string) => [...document.querySelectorAll('button')].find((node) => node.textContent?.trim() === label)
const item = (label: string) => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((node) => node.textContent === label)
const currentScramble = () => container.querySelector('.scramble-display p')?.textContent?.trim().replace(/\s+/g, ' ')
const key = (target: EventTarget, type: string, value: string, code: string) => target.dispatchEvent(new KeyboardEvent(type, { key: value, code, bubbles: true, cancelable: true }))
const openTools = async () => { await act(async () => { key(button('Tools')!, 'keydown', ' ', 'Space') }) }
const choose = async (label: string) => { await openTools(); await act(async () => { item(label)!.click() }) }
const click = async (label: string) => { await act(async () => { button(label)!.click() }) }

beforeEach(async () => {
  vi.clearAllMocks()
  get.mockReset().mockResolvedValue({ event: '333' })
  put.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  state.event = '333'
  useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'practice', inspection: false, holdTime: 0 })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => root.render(<TimerPage />))
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  useSmartCube.setState({ status: 'disconnected' })
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('opens Tools by keyboard without arming the timer and applies the generated scramble to Timer history', async () => {
  expect(currentScramble()).toBe("R U R' F2")
  await choose('Scramble by step')
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('not competition scrambles')
  await click('F2L')
  await click('Generate')
  const practice = document.querySelector('[aria-label="Practice scramble"]')?.textContent
  expect(practice).toBeTruthy()
  await click('Use in Timer')
  expect(currentScramble()).toBe(practice)
  await act(async () => { container.querySelector<HTMLButtonElement>('button[aria-label="Previous scramble"]')!.click() })
  expect(currentScramble()).toBe("R U R' F2")
})

it('blocks an unsupported step and does not offer automatic batches for Other', async () => {
  state.event = 'other'
  await act(async () => root.render(<TimerPage />))
  await openTools()
  expect(item('Scramble by step')?.getAttribute('aria-disabled')).toBe('true')
  expect(item('Bulk scrambles')?.getAttribute('aria-disabled')).toBe('true')
  expect(item('Metronome')?.hasAttribute('aria-disabled')).toBe(false)
})

it('generates, copies and downloads a bulk list without replacing the Timer scramble', async () => {
  generate.mockResolvedValue('D R F')
  const writeText = vi.fn().mockResolvedValue(undefined)
  const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:scrambles')
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  await choose('Bulk scrambles')
  await click('Generate')
  expect(generate.mock.calls.every((call) => call[0] === '333')).toBe(true)
  expect(generate).toHaveBeenCalledTimes(10)
  await click('Copy')
  const expected = Array(10).fill('D R F').join('\n')
  expect(writeText).toHaveBeenCalledWith(expected)
  await click('Download .txt')
  const blob = createObjectURL.mock.calls[0]?.[0] as Blob
  expect(await blob.text()).toBe(`${expected}\n`)
  expect(download.mock.contexts[0]).toMatchObject({ download: 'scrambles-333.txt', href: 'blob:scrambles' })
  expect(currentScramble()).toBe("R U R' F2")
})

it('drops a pending batch when the event changes and does not reopen it on return', async () => {
  let finish!: (scramble: string) => void
  generate.mockReturnValueOnce(new Promise<string>((resolve) => { finish = resolve }))
  await choose('Bulk scrambles')
  await click('Generate')
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Generating scrambles')
  state.event = '222'
  await act(async () => root.render(<TimerPage />))
  await act(async () => finish('old scramble'))
  expect(generate).toHaveBeenCalledTimes(1)
  state.event = '333'
  await act(async () => root.render(<TimerPage />))
  expect(document.querySelector('[aria-label="Generated scrambles"]')).toBeNull()
  expect(button('Generate')).toBeUndefined()
})

it('locks Tools while timing and refuses to insert a solve for a deleted session', async () => {
  vi.useFakeTimers()
  get.mockResolvedValueOnce(undefined)
  await act(async () => { key(window, 'keydown', ' ', 'Space'); vi.advanceTimersByTime(1) })
  await act(async () => { key(window, 'keyup', ' ', 'Space') })
  expect(button('Tools')?.disabled).toBe(true)
  await act(async () => { key(window, 'keydown', ' ', 'Space') })
  expect(transaction).toHaveBeenCalledWith('rw', expect.objectContaining({ get }), expect.objectContaining({ put }), expect.any(Function))
  expect(get).toHaveBeenCalledWith('practice')
  expect(put).not.toHaveBeenCalled()
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('session was deleted')
  await click('Discard unsaved solve')
  expect(button('Tools')?.disabled).toBe(false)
})

it.each([true, false])('keeps the original result when another tab changes the event (live update before stop: %s)', async (liveUpdate) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  get.mockResolvedValue({ event: '222' })
  await act(async () => { key(window, 'keydown', ' ', 'Space'); vi.advanceTimersByTime(1) })
  await act(async () => { key(window, 'keyup', ' ', 'Space') })
  if (liveUpdate) {
    state.event = '222'
    await act(async () => root.render(<TimerPage />))
  }
  vi.advanceTimersByTime(1234)
  await act(async () => { key(window, 'keydown', ' ', 'Space') })
  expect(put).not.toHaveBeenCalled()
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('session event changed')
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('1.23')
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("R U R' F2")

  await click('Retry save')
  expect(put).not.toHaveBeenCalled()
  get.mockResolvedValue({ event: '333' })
  state.event = '333'
  await act(async () => root.render(<TimerPage />))
  await click('Retry save')
  expect(put).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'solve-id', sessionId: 'practice', time: 1234, scramble: "R U R' F2" }))
  expect(container.querySelector('[role="alert"]')).toBeNull()
})

it('keeps the original typing context on blur even if the event changed after entry started', async () => {
  await act(async () => useSettings.setState({ timerInput: 'typing' }))
  const input = container.querySelector<HTMLInputElement>('#manual-solve-time')!
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setValue.call(input, '12.34')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  state.event = '222'
  get.mockResolvedValue({ event: '222' })
  await act(async () => root.render(<TimerPage />))
  await act(async () => input.blur())
  expect(put).not.toHaveBeenCalled()
  expect(container.querySelector('.timer-save-error')?.textContent).toContain('3x3x3 · 12.34')
  expect(container.querySelector('.timer-save-error')?.textContent).toContain("R U R' F2")
  get.mockResolvedValue({ event: '333' })
  await click('Retry save')
  expect(put).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ time: 12340, scramble: "R U R' F2" }))
  expect(input.value).toBe('')
})

it('keeps a StackMat attempt through a live event change when its scramble is unavailable', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  await act(async () => useSettings.setState({ timerInput: 'stackmat' }))
  await click('Connect StackMat')
  await act(async () => {
    hardwareEvent({ type: 'reset', inspect: false })
    hardwareEvent({ type: 'running' })
  })
  state.event = 'other'
  get.mockResolvedValue({ event: 'other' })
  await act(async () => root.render(<TimerPage />))
  expect(currentScramble()).toBe('Use Edit to enter your scramble')
  await act(async () => hardwareEvent({ type: 'stopped', time: 2345 }))
  expect(put).not.toHaveBeenCalled()
  expect(container.querySelector('.timer-save-error')?.textContent).toContain("R U R' F2")
  get.mockResolvedValue({ event: '333' })
  await click('Retry save')
  expect(put).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ time: 2345, scramble: "R U R' F2" }))
})

it('starts a fresh GAN timer attempt when a hardware reset restarts inspection', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { bluetooth: {} }))
  await act(async () => useSettings.setState({ timerInput: 'smarttimer', inspection: true }))
  await click('Connect GAN Timer')
  await act(async () => {
    hardwareEvent({ type: 'reset', inspect: true })
    hardwareEvent({ type: 'running' })
  })
  state.event = '222'
  get.mockResolvedValue({ event: '222' })
  await act(async () => root.render(<TimerPage />))
  await act(async () => {
    hardwareEvent({ type: 'reset', inspect: true })
    hardwareEvent({ type: 'running' })
    hardwareEvent({ type: 'stopped', time: 3456 })
  })
  expect(put).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ time: 3456, scramble: 'U F2' }))
})

it('keeps a smart cube run and its move data when the session becomes incompatible', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  const firstMove = await scrambledPattern("R U R' F2 R")
  const solved = await scrambledPattern('')
  await act(async () => {
    useSmartCube.setState({ status: 'connected' })
    useSettings.setState({ timerInput: 'smartcube' })
  })
  await click('Skip scramble check')
  await act(async () => smartMove!({ move: 'R', timestamp: 100 }, firstMove))
  state.event = '222'
  get.mockResolvedValue({ event: '222' })
  await act(async () => root.render(<TimerPage />))
  await act(async () => smartMove!({ move: 'U', timestamp: 2100 }, solved))
  expect(put).not.toHaveBeenCalled()
  expect(container.querySelector('.timer-save-error')?.textContent).toContain("R U R' F2")
  get.mockResolvedValue({ event: '333' })
  await click('Retry save')
  expect(put).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ time: 2000, moves: 'R U', moveTimes: [0, 2000] }))
})

it('retries the same solve after a storage failure without changing its ID or result', async () => {
  vi.useFakeTimers()
  put.mockRejectedValueOnce(new Error('Storage failure'))
  await act(async () => { key(window, 'keydown', ' ', 'Space'); vi.advanceTimersByTime(1) })
  await act(async () => { key(window, 'keyup', ' ', 'Space') })
  await act(async () => { key(window, 'keydown', ' ', 'Space') })
  expect(container.querySelector('.timer-save-error')?.textContent).toContain('Keep this page open and retry')
  await click('Retry save')
  expect(put).toHaveBeenCalledTimes(2)
  expect(put.mock.calls[1]?.[0]).toEqual(put.mock.calls[0]?.[0])
  expect(container.querySelector('.timer-save-error')).toBeNull()
})
