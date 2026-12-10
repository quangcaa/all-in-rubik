import type { Solve } from '@rubik/shared/lib/types'

export function selectAverage(solves: Solve[], end: number, n: number) {
  const group = solves.slice(end - n + 1, end + 1)
  return group.length === n ? { sessionId: group[0].sessionId, ids: group.map((s) => s.id) } : null
}

export function resolveAverage(solves: Solve[], selection: { sessionId: string; ids: string[] } | null): Solve[] | null {
  if (!selection || !selection.ids.length) return null
  const start = solves.findIndex((s) => s.id === selection.ids[0] && s.sessionId === selection.sessionId)
  if (start < 0) return null
  const group = solves.slice(start, start + selection.ids.length)
  return group.length === selection.ids.length && group.every((s, i) => s.id === selection.ids[i] && s.sessionId === selection.sessionId) ? group : null
}
