import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session, Solve } from '@rubik/shared/lib/types'
import { changeSessionEvent, db, updateSessionSolves } from './db'

const state = vi.hoisted(() => ({
  sessions: new Map<string, Session>(),
  solves: new Map<string, Solve>(),
  failPut: false,
  failDelete: false,
  transaction: vi.fn(),
  inTransaction: false,
}))

vi.mock('dexie', () => ({
  default: class {
    version() { return { stores: () => ({ upgrade: vi.fn() }) } }
    on() {}
    sessions = {
      get: async (id: string) => state.sessions.get(id),
      orderBy: () => ({ last: async () => [...state.sessions.values()].sort((a, b) => a.order - b.order).at(-1) }),
      add: async (session: Session) => state.sessions.set(session.id, session),
      update: async (id: string, changes: Partial<Session>) => state.sessions.set(id, { ...state.sessions.get(id)!, ...changes }),
      delete: async (id: string) => {
        if (state.failDelete) throw new Error('delete failed')
        state.sessions.delete(id)
      },
    }
    solves = {
      bulkGet: async (ids: string[]) => ids.map((id) => state.solves.get(id)),
      bulkPut: async (solves: Solve[]) => {
        for (const solve of solves) {
          state.solves.set(solve.id, solve)
          if (state.failPut) throw new Error('write failed')
        }
      },
      where: () => ({
        equals: (id: string) => ({ count: async () => [...state.solves.values()].filter((solve) => solve.sessionId === id).length }),
        between: ([id]: [string]) => ({ toArray: async () => [...state.solves.values()].filter((solve) => solve.sessionId === id) }),
      }),
    }
    async transaction<T>(mode: string, ...args: [...unknown[], () => Promise<T>]) {
      const run = args.pop() as () => Promise<T>
      state.transaction(mode, ...args)
      if (state.inTransaction) return run()
      const sessions = new Map(state.sessions)
      const solves = new Map(state.solves)
      state.inTransaction = true
      try {
        return await run()
      } catch (error) {
        state.sessions = sessions
        state.solves = solves
        throw error
      } finally {
        state.inTransaction = false
      }
    }
  },
}))

const source: Session = { id: 'source', name: 'Source', event: '333', createdAt: 1, order: 1 }
const target: Session = { ...source, id: 'target', name: 'Target', order: 2 }
const other: Session = { ...source, id: 'other', event: '222', order: 3 }
const first: Solve = {
  id: 'first', sessionId: source.id, time: 15250, penalty: '+2', scramble: "R U R'", createdAt: 100,
  comment: 'Practice note', moves: 'R U', moveTimes: [1, 10],
}
const second: Solve = { ...first, id: 'second', penalty: 'DNF', createdAt: 200 }
const existing: Solve = { ...first, id: 'existing', sessionId: target.id }

beforeEach(() => {
  state.sessions = new Map([source, target, other].map((session) => [session.id, session]))
  state.solves = new Map([first, second, existing].map((solve) => [solve.id, solve]))
  state.failPut = false
  state.failDelete = false
  state.transaction.mockClear()
})

describe('session solve operations', () => {
  it('moves only selected solves while preserving metadata and destination solves', async () => {
    const result = await updateSessionSolves(source.id, { kind: 'move', destinationId: target.id, solveIds: [first.id, first.id] })
    expect(result).toEqual(target)
    expect(state.transaction).toHaveBeenCalledExactlyOnceWith('rw', db.sessions, db.solves)
    expect([...state.solves.values()]).toEqual([{ ...first, sessionId: target.id }, second, existing])
    expect(state.sessions.get(source.id)).toEqual(source)
  })

  it('splits into a named session of the same event, leaving other solves in place', async () => {
    const result = await updateSessionSolves(source.id, { kind: 'split', name: '  Focus  ', solveIds: [second.id] })
    expect(result).toMatchObject({ name: 'Focus', event: source.event, order: 4 })
    expect(state.sessions.get(result.id)).toEqual(result)
    expect([...state.solves.values()]).toEqual([first, { ...second, sessionId: result.id }, existing])
  })

  it('moves all source solves and removes the source only for a confirmed merge', async () => {
    await updateSessionSolves(source.id, { kind: 'merge', destinationId: target.id, confirmed: true })
    expect(state.sessions.has(source.id)).toBe(false)
    expect([...state.solves.values()]).toEqual([{ ...first, sessionId: target.id }, { ...second, sessionId: target.id }, existing])
  })

  it.each([source.id, other.id, 'missing'])('rejects an invalid destination: %s', async (destinationId) => {
    await expect(updateSessionSolves(source.id, { kind: 'move', solveIds: [first.id], destinationId })).rejects.toThrow('same event')
    expect([...state.solves.values()]).toEqual([first, second, existing])
  })

  it.each([existing.id, 'missing'])('rejects stale selections as a whole: %s', async (id) => {
    await expect(updateSessionSolves(source.id, { kind: 'move', solveIds: [first.id, id], destinationId: target.id })).rejects.toThrow('no longer belong')
    expect([...state.solves.values()]).toEqual([first, second, existing])
  })

  it('rejects a split that would empty the source', async () => {
    await expect(updateSessionSolves(source.id, { kind: 'split', name: 'Focus', solveIds: [first.id, second.id] })).rejects.toThrow('Leave at least one')
    expect([...state.sessions.values()]).toEqual([source, target, other])
    expect([...state.solves.values()]).toEqual([first, second, existing])
  })

  it('bubbles a failed split write so the transaction can roll back the new session', async () => {
    state.failPut = true
    await expect(updateSessionSolves(source.id, { kind: 'split', name: 'Focus', solveIds: [first.id] })).rejects.toThrow('write failed')
    expect([...state.sessions.values()]).toEqual([source, target, other])
    expect([...state.solves.values()]).toEqual([first, second, existing])
  })

  it('bubbles a failed merge deletion so the transaction can roll back the moves', async () => {
    state.failDelete = true
    await expect(updateSessionSolves(source.id, { kind: 'merge', destinationId: target.id, confirmed: true })).rejects.toThrow('delete failed')
    expect([...state.sessions.values()]).toEqual([source, target, other])
    expect([...state.solves.values()]).toEqual([first, second, existing])
  })

  it('allows a new event only when the session has no solves', async () => {
    await expect(changeSessionEvent(source.id, '222')).rejects.toThrow('without mixing solves')
    await changeSessionEvent(other.id, '333')
    expect(state.sessions.get(source.id)?.event).toBe('333')
    expect(state.sessions.get(other.id)?.event).toBe('333')
  })
})
