import { describe, expect, it } from 'vitest'
import { stackmatEvents } from './hardware-timer-connection'
import type { HardwareTimerEvent } from './hardware-timer-state'

describe('StackMat event edges', () => {
  it('maps reset, hand readiness, running, stop and reset without duplicate saves', () => {
    const events: HardwareTimerEvent[] = []
    const driver = stackmatEvents((event) => events.push(event))
    driver.accept({ header: 'I', time: 0 })
    driver.accept({ header: 'C', time: 0 })
    driver.accept({ header: 'A', time: 0 })
    driver.accept({ header: ' ', time: 120 })
    driver.accept({ header: ' ', time: 240 })
    driver.accept({ header: 'S', time: 12345 })
    driver.accept({ header: 'S', time: 12345 })
    expect(events.filter((event) => event.type === 'stopped')).toEqual([{ type: 'stopped', time: 12345 }])
    expect(events).toContainEqual({ type: 'ready' })
    driver.accept({ header: 'I', time: 0 })
    expect(events.at(-2)).toEqual({ type: 'reset', inspect: true })
  })
  it('does not generate stop on a stale display and clears running on signal loss', () => {
    const events: HardwareTimerEvent[] = []
    const driver = stackmatEvents((event) => events.push(event))
    driver.accept({ header: 'S', time: 12345 })
    driver.accept({ header: 'S', time: 12345 })
    expect(events).toEqual([])
    driver.accept({ header: ' ', time: 300 })
    driver.lost()
    driver.accept({ header: 'S', time: 1000 })
    expect(events.filter((event) => event.type === 'stopped')).toEqual([])
  })
})
