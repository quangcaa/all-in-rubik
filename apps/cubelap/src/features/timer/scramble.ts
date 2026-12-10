import { randomScrambleForEvent } from 'cubing/scramble'
import type { EventId } from '@rubik/shared/lib/events'
import { eventInfo } from '@rubik/shared/lib/events'

/**
 * Hàng đợi scramble: luôn sinh sẵn 1 scramble ở nền để bấm "next" không phải chờ.
 * Scramble random-state được sinh trong Web Worker của cubing.js.
 */
const queues = new Map<EventId, Promise<string>[]>()

export function generateScramble(event: EventId): Promise<string> {
  if (event === 'other') return Promise.resolve('')
  return randomScrambleForEvent(eventInfo(event).scrambleEvent).then((alg) => alg.toString())
}

export function nextScramble(event: EventId): Promise<string> {
  let q = queues.get(event)
  if (!q) {
    q = []
    queues.set(event, q)
  }
  const current = q.shift() ?? generateScramble(event)
  // Sinh trước scramble tiếp theo
  const upcoming = generateScramble(event)
  // Observe prefetch failures immediately, but keep rejection for the next request.
  // Otherwise a failed background worker produces an unhandled rejection.
  void upcoming.catch(() => {})
  q.push(upcoming)
  return current
}
