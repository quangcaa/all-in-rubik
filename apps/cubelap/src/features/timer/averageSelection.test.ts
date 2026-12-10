import { describe, expect, it } from 'vitest'
import type { Solve } from '@rubik/shared/lib/types'
import { resolveAverage, selectAverage } from './averageSelection'

const solves: Solve[] = Array.from({ length: 8 }, (_, i) => ({ id: String(i), sessionId: 'session-a', time: 10000 + i, penalty: 'none', scramble: 'R U', createdAt: i }))

describe('average dialog selection', () => {
  it('anchors the original group while new solves arrive', () => {
    const selection = selectAverage(solves, 5, 3)
    expect(resolveAverage([...solves, { ...solves[0], id: 'new' }], selection)?.map((s) => s.id)).toEqual(['3', '4', '5'])
  })
  it('preserves the group when a preceding solve is removed', () => {
    expect(resolveAverage(solves.slice(1), selectAverage(solves, 5, 3))?.map((s) => s.id)).toEqual(['3', '4', '5'])
  })
  it('invalidates deleted members rather than silently replacing them', () => {
    expect(resolveAverage(solves.filter((s) => s.id !== '4'), selectAverage(solves, 5, 3))).toBeNull()
  })
  it('invalidates a changed session and reordered group', () => {
    const selection = selectAverage(solves, 5, 3)
    expect(resolveAverage(solves.map((s) => ({ ...s, sessionId: 'session-b' })), selection)).toBeNull()
    expect(resolveAverage([...solves].reverse(), selection)).toBeNull()
  })
  it('returns live penalty and note changes', () => {
    const updated = solves.map((s) => s.id === '4' ? { ...s, penalty: '+2' as const, comment: 'updated' } : s)
    expect(resolveAverage(updated, selectAverage(solves, 5, 3))?.[1]).toEqual(updated[4])
  })
  it('rejects incomplete selections', () => {
    expect(selectAverage(solves, 1, 5)).toBeNull()
    expect(resolveAverage(solves, null)).toBeNull()
  })
})
