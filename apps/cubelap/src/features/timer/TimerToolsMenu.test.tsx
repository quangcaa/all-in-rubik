// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { useFocusMode } from '../../components/layout/focusMode'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import type { KPattern } from 'cubing/kpuzzle'
import type { EventId } from '@rubik/shared/lib/events'
import type { Solve } from '@rubik/shared/lib/types'
import { scrambledPattern, useSmartCube, type SmartMove } from '../bluetooth/smartCube'
import type { HardwareTimerEvent } from './hardware-timer-state'
import { Layout } from '../../components/layout/Layout'
import Timer from './TimerPage'

function TimerPage() {
  return <MemoryRouter><Layout><Timer /></Layout></MemoryRouter>
}

const { state, put, get, update, transaction } = vi.hoisted(() => ({
  state: { event: '333' as EventId, solves: [] as Solve[] }, put: vi.fn(), get: vi.fn(), update: vi.fn(),
  transaction: vi.fn(async (_mode, _sessions, _solves, action: () => Promise<void>) => action()),
}))
vi.mock('./useCurrentSession', () => ({ useCurrentSession: () => {
  const session = { id: 'practice', name: 'Practice', event: state.event }
  return { session, sessions: [session], solves: state.solves, times: [], setCurrent: vi.fn() }
} }))
vi.mock('./ScramblePreview', () => ({ ScramblePreview: () => null }))
vi.mock('./scramble', () => ({
  nextScramble: async (event: EventId) => event === 'other' ? '' : event === '222' ? 'U F2' : "R U R' F2",
}))
vi.mock('../../db/db', () => ({ db: { transaction, sessions: { get }, solves: { put, update } }, uid: () => 'solve-id' }))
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
const click = async (label: string) => { await act(async () => { button(label)!.click() }) }

beforeEach(async () => {
  vi.clearAllMocks()
  get.mockReset().mockResolvedValue({ event: '333' })
  put.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  state.event = '333'
  state.solves = []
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

it('keeps navigation and timer controls in one header and hides it in focus mode', async () => {
  const headers = container.querySelectorAll('header')
  expect(headers).toHaveLength(1)
  const header = headers[0]
  for (const label of ['Session', 'Cube type', 'Timer input method', 'Timer actions']) {
    expect(header.querySelector(`[aria-label="${label}"]`)).not.toBeNull()
  }
  expect(header.contains(button('Tools')!)).toBe(true)
  await act(async () => useFocusMode.getState().setManualFocus(true))
  expect(header.hidden).toBe(true)
  await act(async () => useFocusMode.getState().setManualFocus(false))
  expect(header.hidden).toBe(false)
})

it('opens Settings from the rightmost Timer menu with the keyboard', async () => {
  const header = container.querySelector('header')!
  const trigger = header.lastElementChild!.querySelector<HTMLButtonElement>('button[aria-label="Timer actions"]')!
  expect(header.querySelector('a[href="/settings"]')).toBeNull()
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  await act(async () => { key(trigger, 'keydown', 'Enter', 'Enter') })
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
  const settings = item('Settings')!
  expect(settings.getAttribute('href')).toBe('/settings')
  await act(async () => { key(settings, 'keydown', 'Enter', 'Enter') })
  expect(container.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/settings')
  expect(document.querySelector('[role="menu"][aria-label="Timer actions"]')).toBeNull()
})

it('opens Tools by keyboard without arming the timer and lists only Metronome', async () => {
  await act(async () => useSettings.setState({ inspection: true }))
  await openTools()
  const menu = document.querySelector('[role="menu"][aria-label="Tools"]')!
  await act(async () => { key(menu, 'keyup', ' ', 'Space') })
  expect([...menu.querySelectorAll('[role="menuitem"]')].map((node) => node.textContent)).toEqual(['Metronome'])
  expect(button('Tools')?.disabled).toBe(false)
  await act(async () => { key(item('Metronome')!, 'keydown', 'Enter', 'Enter') })
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Metronome')
  expect(document.querySelector('[role="menu"][aria-label="Tools"]')).toBeNull()
  expect(currentScramble()).toBe("R U R' F2")
})

it('keeps Metronome available for Other', async () => {
  state.event = 'other'
  await act(async () => root.render(<TimerPage />))
  await openTools()
  expect(item('Metronome')?.hasAttribute('aria-disabled')).toBe(false)
})

const touch = (target: Element, type: string, x = 30, y = 30) => {
  const point = new Touch({ identifier: 1, target, clientX: x, clientY: y })
  const touches = type === 'touchend' ? [] : [point]
  return target.dispatchEvent(new TouchEvent(type, { touches, changedTouches: [point], bubbles: true, cancelable: true }))
}

it('leaves Space to a focused Next scramble button instead of opening inspection', async () => {
  await act(async () => useSettings.setState({ inspection: true }))
  const next = container.querySelector<HTMLButtonElement>('button[aria-label="Next scramble"]')!
  next.focus()
  await act(async () => {
    expect(key(next, 'keydown', ' ', 'Space')).toBe(true)
    expect(key(next, 'keyup', ' ', 'Space')).toBe(true)
    // Synthetic key events do not issue the browser's native click.
    next.click()
  })
  expect(button('Tools')?.disabled).toBe(false)
  expect(container.querySelector<HTMLButtonElement>('button[aria-label="Previous scramble"]')?.disabled).toBe(false)
})

it.each(['+2', 'DNF'] as const)('leaves the nested %s penalty button tappable without starting inspection', async (penalty) => {
  state.solves = [{ id: 'previous', sessionId: 'practice', time: 1234, penalty: 'none', scramble: 'R U', createdAt: 1 }]
  await act(async () => {
    useSettings.setState({ inspection: true })
    root.render(<TimerPage />)
  })
  const control = [...container.querySelectorAll<HTMLButtonElement>('.timer-last-penalties button')].find((button) => button.textContent === penalty)!
  await act(async () => {
    expect(touch(control, 'touchstart')).toBe(true)
    expect(touch(control, 'touchend')).toBe(true)
    control.click()
  })
  expect(button('Tools')?.disabled).toBe(false)
  expect(update).toHaveBeenCalledExactlyOnceWith('previous', { penalty })
})

it('cancels a timer swipe and still supports tap, hold, and touch stop', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  await act(async () => useSettings.setState({ inspection: true, holdTime: 100 }))
  const area = container.querySelector('.cube-desk-clock .no-select')!
  const digits = () => area.querySelector('.timer-digits')?.textContent
  const gesture = (type: string, x?: number, y?: number) => touch(area, type, x, y)
  vi.advanceTimersByTime(1)
  await act(async () => { gesture('touchstart'); gesture('touchmove', 70); gesture('touchend', 70) })
  expect(digits()).toMatch(/^0\.0+$/)
  expect(button('Tools')?.disabled).toBe(false)
  expect(put).not.toHaveBeenCalled()
  await act(async () => { gesture('touchstart'); gesture('touchend', 32) })
  expect(digits()).toBe('15')
  await act(async () => { gesture('touchstart'); vi.advanceTimersByTime(101); gesture('touchmove', 30, 70); gesture('touchend', 30, 70) })
  expect(digits()).toBe('15')
  expect(put).not.toHaveBeenCalled()
  await act(async () => { gesture('touchstart'); vi.advanceTimersByTime(101); gesture('touchend') })
  expect(digits()).toMatch(/^0\.0+$/)
  expect(button('Tools')?.disabled).toBe(true)
  vi.advanceTimersByTime(1234)
  await act(async () => { gesture('touchstart'); gesture('touchend') })
  expect(put).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ time: 1234, penalty: 'none' }))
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
