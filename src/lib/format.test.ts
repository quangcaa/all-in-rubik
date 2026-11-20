import { describe, expect, it } from 'vitest'
import { parseTimeInput } from './format'

describe('manual entry decimal preference', () => {
  it('preserves implicit centiseconds by default', () => {
    expect(parseTimeInput('1234')).toEqual({ time: 12340, penalty: 'none' })
    expect(parseTimeInput('10234', false)).toEqual({ time: 62340, penalty: 'none' })
  })
  it.each(['1234', '1234+', '1:02', '12', '', '0.00', '1.2:03', 'abc'])('rejects %s when a decimal is required', (value) => {
    expect(parseTimeInput(value, true)).toBeNull()
  })
  it.each([['12.34', 12340], ['1:02.34', 62340], ['1:02:03.456', 3723456]])('accepts explicit time %s', (value, time) => {
    expect(parseTimeInput(value as string, true)).toEqual({ time, penalty: 'none' })
  })
  it('keeps DNF and total-time +2 semantics', () => {
    expect(parseTimeInput(' dnf ', true)).toEqual({ time: 0, penalty: 'DNF' })
    expect(parseTimeInput('12.34+', true)).toEqual({ time: 10340, penalty: '+2' })
  })
})
