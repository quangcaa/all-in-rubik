import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session, Solve } from '@rubik/shared/lib/types'
import { changeSessionEvent } from './db'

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

describe('session operations', () => {
  it('allows a new event only when the session has no solves', async () => {
    await expect(changeSessionEvent(source.id, '222')).rejects.toThrow('without mixing solves')
    await changeSessionEvent(other.id, '333')
    expect(state.sessions.get(source.id)?.event).toBe('333')
    expect(state.sessions.get(other.id)?.event).toBe('333')
  })
})
