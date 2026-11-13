import { describe, expect, it } from 'vitest'
import { CUBEDESK_EVENTS, EVENTS, eventInfo } from './events'

const wcaEvents = ['222', '333', '444', '555', '666', '777', '333bf', '333oh', '333fm', 'clock', 'minx', 'pyram', 'skewb', 'sq1', '444bf', '555bf', '333mbf']

describe('event catalogue', () => {
  it('matches the live CubeDesk menu order and maps 2x2 OH correctly', () => {
    expect(CUBEDESK_EVENTS.map((entry) => entry.name)).toEqual(['2x2', '3x3', '4x4', '5x5', '6x6', '7x7', 'Square-1', 'Pyraminx', 'Clock', 'Skewb', 'Megaminx', '3x3 Mirror', '2x2 One-Handed', '3x3 One-Handed', '3x3 Blind', 'Other'])
    expect(eventInfo('222oh').scrambleEvent).toBe('222')
    expect(eventInfo('other').scrambleEvent).toBe('')
  })
  it('includes all 17 WCA events with their own scramble mappings', () => {
    for (const id of wcaEvents) {
      const event = EVENTS.find((entry) => entry.id === id)
      expect(event, id).toBeDefined()
      expect(event?.scrambleEvent).toBe(id)
    }
  })

  it('has unique event IDs and maps Mirror moves to the 3x3 scrambler', () => {
    expect(new Set(EVENTS.map((entry) => entry.id)).size).toBe(EVENTS.length)
    expect(eventInfo('333mirror')).toMatchObject({ puzzle: '3x3x3', scrambleEvent: '333' })
  })
})
