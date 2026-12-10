import type { PuzzleID } from 'cubing/twisty'

export type EventId =
  | '222'
  | '222oh'
  | 'other'
  | '333'
  | '444'
  | '555'
  | '666'
  | '777'
  | '333bf'
  | '333oh'
  | '333fm'
  | '444bf'
  | '555bf'
  | '333mbf'
  | '333mirror'
  | 'pyram'
  | 'minx'
  | 'skewb'
  | 'sq1'
  | 'clock'

export interface EventInfo {
  id: EventId
  name: string
  /** Puzzle dùng để hiển thị trên twisty-player */
  puzzle: PuzzleID
  /** Event ID truyền cho randomScrambleForEvent */
  scrambleEvent: string
}

export const EVENTS: EventInfo[] = [
  { id: '333', name: '3x3x3', puzzle: '3x3x3', scrambleEvent: '333' },
  { id: '222', name: '2x2x2', puzzle: '2x2x2', scrambleEvent: '222' },
  { id: '444', name: '4x4x4', puzzle: '4x4x4', scrambleEvent: '444' },
  { id: '555', name: '5x5x5', puzzle: '5x5x5', scrambleEvent: '555' },
  { id: '666', name: '6x6x6', puzzle: '6x6x6', scrambleEvent: '666' },
  { id: '777', name: '7x7x7', puzzle: '7x7x7', scrambleEvent: '777' },
  { id: '333oh', name: '3x3 One-Handed', puzzle: '3x3x3', scrambleEvent: '333oh' },
  { id: '333bf', name: '3x3 Blindfolded', puzzle: '3x3x3', scrambleEvent: '333bf' },
  { id: '333fm', name: '3x3 Fewest Moves', puzzle: '3x3x3', scrambleEvent: '333fm' },
  { id: '444bf', name: '4x4 Blindfolded', puzzle: '4x4x4', scrambleEvent: '444bf' },
  { id: '555bf', name: '5x5 Blindfolded', puzzle: '5x5x5', scrambleEvent: '555bf' },
  { id: '333mbf', name: '3x3 Multi-Blind', puzzle: '3x3x3', scrambleEvent: '333mbf' },
  // Mirror uses the same move group as 3x3; preview represents the moves, not the shape.
  { id: '333mirror', name: '3x3 Mirror', puzzle: '3x3x3', scrambleEvent: '333' },
  { id: 'pyram', name: 'Pyraminx', puzzle: 'pyraminx', scrambleEvent: 'pyram' },
  { id: 'skewb', name: 'Skewb', puzzle: 'skewb', scrambleEvent: 'skewb' },
  { id: 'minx', name: 'Megaminx', puzzle: 'megaminx', scrambleEvent: 'minx' },
  { id: 'sq1', name: 'Square-1', puzzle: 'square1', scrambleEvent: 'sq1' },
  { id: 'clock', name: 'Clock', puzzle: 'clock', scrambleEvent: 'clock' },
  { id: '222oh', name: '2x2 One-Handed', puzzle: '2x2x2', scrambleEvent: '222' },
  // Other requires an explicit user-supplied scramble, never a fake 3x3 fallback.
  { id: 'other', name: 'Other', puzzle: '3x3x3', scrambleEvent: '' },
]

/** Menu verified on CubeDesk's live timer, in the same order. */
export const CUBEDESK_EVENTS: { id: EventId; name: string }[] = [
  { id: '222', name: '2x2' }, { id: '333', name: '3x3' },
  { id: '444', name: '4x4' }, { id: '555', name: '5x5' },
  { id: '666', name: '6x6' }, { id: '777', name: '7x7' },
  { id: 'sq1', name: 'Square-1' }, { id: 'pyram', name: 'Pyraminx' },
  { id: 'clock', name: 'Clock' }, { id: 'skewb', name: 'Skewb' },
  { id: 'minx', name: 'Megaminx' }, { id: '333mirror', name: '3x3 Mirror' },
  { id: '222oh', name: '2x2 One-Handed' }, { id: '333oh', name: '3x3 One-Handed' },
  { id: '333bf', name: '3x3 Blind' }, { id: 'other', name: 'Other' },
]

export const EVENT_MAP = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, EventInfo>

export function eventInfo(id: EventId): EventInfo {
  return EVENT_MAP[id] ?? EVENT_MAP['333']
}
