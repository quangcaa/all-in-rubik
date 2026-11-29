import { describe, expect, it } from 'vitest'
import { initialHardwareState, transitionHardware, type HardwareTimerEvent } from './hardware-timer-state'

describe('hardware timer lifecycle', () => {
  function attempt(inspection = false, inspectionDuration = 15) {
    let state = initialHardwareState()
    return {
      get state() { return state },
      send(event: HardwareTimerEvent, now = 0, enabled = true) {
        const next = transitionHardware(state, event, now, enabled, inspection, inspectionDuration)
        state = next.state
        return next.result
      },
    }
  }
  it('requires reset before accepting a solve and saves authoritative hardware time once', () => {
    const timer = attempt()
    expect(timer.send({ type: 'stopped', time: 12345 })).toBeUndefined()
    timer.send({ type: 'running' })
    expect(timer.state.phase).toBe('idle')
    timer.send({ type: 'reset', inspect: false })
    timer.send({ type: 'ready' })
    expect(timer.state.phase).toBe('ready')
    timer.send({ type: 'running' }, 1000)
    expect(timer.send({ type: 'stopped', time: 12345 }, 14000)).toEqual({ time: 12345, penalty: 'none' })
    expect(timer.send({ type: 'stopped', time: 12345 }, 14100)).toBeUndefined()
  })
  it.each([[20000, 'none'], [20001, '+2'], [22000, '+2'], [22001, 'DNF']])('uses custom inspection boundaries at %i ms', (used, penalty) => {
    const timer = attempt(true, 20)
    timer.send({ type: 'reset', inspect: true }, 100)
    timer.send({ type: 'running' }, Number(used) + 100)
    expect(timer.send({ type: 'stopped', time: 1000 })?.penalty).toBe(penalty)
  })
  it('uses received running time to compensate for audio latency', () => {
    const timer = attempt()
    timer.send({ type: 'reset', inspect: false })
    timer.send({ type: 'running', time: 120 }, 1000)
    expect(timer.state.startedAt).toBe(880)
    timer.send({ type: 'running', time: 300 }, 1200)
    expect(timer.state.startedAt).toBe(880)
  })
  for (const [used, penalty] of [[15000, 'none'], [15001, '+2'], [17000, '+2'], [17001, 'DNF']] as const) {
    it(`applies ${penalty} for ${used} ms inspection`, () => {
      const timer = attempt(true)
      timer.send({ type: 'reset', inspect: true }, 100)
      timer.send({ type: 'hands-on' }, 200)
      timer.send({ type: 'ready' }, 300)
      timer.send({ type: 'running' }, used + 100)
      expect(timer.send({ type: 'stopped', time: 1234 }, used + 1500)?.penalty).toBe(penalty)
    })
  }
  for (const event of ['disconnect', 'signal-lost', 'cancel'] as const) {
    it(`${event} invalidates unfinished attempts until reset`, () => {
      const timer = attempt()
      timer.send({ type: 'reset', inspect: false })
      timer.send({ type: 'running' })
      timer.send({ type: event })
      timer.send({ type: 'running' })
      expect(timer.send({ type: 'stopped', time: 9999 })).toBeUndefined()
      expect(timer.state).toEqual(initialHardwareState())
    })
  }
  it('rejects input while blocked and invalid final times', () => {
    const timer = attempt()
    timer.send({ type: 'reset', inspect: false })
    timer.send({ type: 'running' }, 100, false)
    expect(timer.send({ type: 'stopped', time: 1000 })).toBeUndefined()
    timer.send({ type: 'reset', inspect: false })
    timer.send({ type: 'running' })
    for (const time of [NaN, Infinity, -1, 0]) expect(timer.send({ type: 'stopped', time })).toBeUndefined()
  })
  it('repeated idle packets do not restart inspection', () => {
    const timer = attempt(true)
    timer.send({ type: 'reset', inspect: true }, 100)
    timer.send({ type: 'reset', inspect: false }, 1000)
    expect(timer.state.inspectionAt).toBe(100)
  })
  it('does not charge audio transport latency as inspection time', () => {
    const timer = attempt(true)
    timer.send({ type: 'reset', inspect: true }, 100)
    timer.send({ type: 'running', time: 120 }, 15150)
    expect(timer.send({ type: 'stopped', time: 1234 }, 16000)?.penalty).toBe('none')
  })
})
