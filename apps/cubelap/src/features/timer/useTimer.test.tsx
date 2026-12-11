// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTimer, type TimerOptions } from './useTimer'

let root: Root
let container: HTMLDivElement
let timer: ReturnType<typeof useTimer>
let now: number
const finish = vi.fn()
function Harness({ options }: { options: Partial<TimerOptions> }) {
  timer = useTimer({ inspection: false, holdTime: 0, enabled: true, onFinish: finish, ...options })
  return null
}
async function mount(options: Partial<TimerOptions> = {}) {
  await act(async () => { root.render(<Harness options={options} />) })
}
async function key(type: 'keydown' | 'keyup', code: string, target: EventTarget = window, repeat = false) {
  const event = new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true, repeat })
  await act(async () => { target.dispatchEvent(event) })
  return event.defaultPrevented
}
async function start() {
  await key('keydown', 'Space')
  await act(async () => { vi.advanceTimersByTime(1) })
  await key('keyup', 'Space')
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  now = 100
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  finish.mockClear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('keyboard timer preferences', () => {
  it.each(['any', 'space'] as const)('honors %s stop keys', async (stopKey) => {
    await mount({ stopKey })
    await start()
    expect(timer.phase).toBe('running')
    now += 1234
    await key('keydown', 'KeyA')
    expect(finish).toHaveBeenCalledTimes(stopKey === 'any' ? 1 : 0)
    if (stopKey === 'space') await key('keydown', 'Space')
    expect(finish).toHaveBeenCalledWith(1234, 'none')
  })
  it.each(['cancel', 'ignore'] as const)('honors Escape %s without saving', async (escapeAction) => {
    await mount({ escapeAction })
    await start()
    await key('keydown', 'Escape')
    expect(timer.phase).toBe(escapeAction === 'cancel' ? 'idle' : 'running')
    expect(finish).not.toHaveBeenCalled()
  })
  it('leaves Space and repeated Space to a focused native button without starting inspection', async () => {
    const onAttemptStart = vi.fn()
    await mount({ inspection: true, onAttemptStart })
    const button = container.appendChild(document.createElement('button'))
    button.focus()
    expect(await key('keydown', 'Space', button)).toBe(false)
    expect(await key('keydown', 'Space', button, true)).toBe(false)
    expect(await key('keyup', 'Space', button)).toBe(false)
    expect(timer.phase).toBe('idle')
    expect(onAttemptStart).not.toHaveBeenCalled()
  })
  it.each(['any', 'space'] as const)('still stops globally from a focused native button in %s mode', async (stopKey) => {
    await mount({ stopKey })
    await start()
    const button = container.appendChild(document.createElement('button'))
    button.focus()
    now += 1234
    const stopCode = stopKey === 'space' ? 'Space' : 'KeyA'
    expect(await key('keydown', stopCode, button)).toBe(true)
    expect(timer.phase).toBe('stopped')
    expect(await key('keyup', stopCode, button)).toBe(true)
    expect(timer.phase).toBe('idle')
    expect(finish).toHaveBeenCalledExactlyOnceWith(1234, 'none')
  })
  it('does not consume typing or disabled controls', async () => {
    await mount()
    const input = document.createElement('input')
    container.append(input)
    await key('keydown', 'Space', input)
    expect(timer.phase).toBe('idle')
    await mount({ enabled: false })
    await start()
    expect(timer.phase).toBe('idle')
    expect(finish).not.toHaveBeenCalled()
  })
  it('announces fixed 8s and 12s thresholds once with custom inspection duration', async () => {
    const alert = vi.fn()
    await mount({ inspection: true, inspectionDuration: 20, onInspectionAlert: alert })
    await start()
    const tick = () => {
      const callback = vi.mocked(requestAnimationFrame).mock.calls.at(-1)![0]
      callback(now)
    }
    now = 8099
    await act(async () => { tick() })
    expect(alert).not.toHaveBeenCalled()
    now = 8100
    await act(async () => { tick(); tick() })
    expect(alert.mock.calls).toEqual([[8]])
    now = 12100
    await act(async () => { tick(); tick() })
    expect(alert.mock.calls).toEqual([[8], [12]])
  })

  it.each([[20000, 'none'], [20001, '+2'], [22000, '+2'], [22001, 'DNF']] as const)('uses custom inspection boundary %i', async (used, penalty) => {
    await mount({ inspection: true, inspectionDuration: 20 })
    await start()
    expect(timer.phase).toBe('inspecting')
    expect(timer.inspectionLeft).toBe(20000)
    now += used
    await start()
    if (penalty !== 'DNF') {
      now += 1000
      await key('keydown', 'Space')
    }
    expect(finish).toHaveBeenCalledWith(penalty === 'DNF' ? 0 : 1000, penalty)
  })
})
