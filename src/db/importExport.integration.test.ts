// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, readTrainerCatalog } from './db'
import { exportAll, importFile } from './importExport'
import type { Session, Solve } from '../lib/types'

const legacyKey = 'air-trainer-catalog'
const custom = { id: 'trainer-custom-one', name: 'Custom One', group: 'trainer-custom', set: 'oll' as const, algs: ['R U'] }
const legacy = { view: 'list' as const, favorites: ['pll-t', custom.id], custom: [custom] }
const incoming = { view: 'grid' as const, favorites: ['oll-1'], custom: [] }
const oldSession: Session = { id: 'old', name: 'Old', event: '333', order: 1, createdAt: 10 }
const oldSolve: Solve = { id: 'old-solve', sessionId: 'old', time: 1000, penalty: 'none', scramble: 'R', createdAt: 11 }
const newSession: Session = { ...oldSession, id: 'new', name: 'New' }
const newSolve: Solve = { ...oldSolve, id: 'new-solve', sessionId: newSession.id }
const v4 = JSON.stringify({
  app: 'all-in-rubik', version: 4, sessions: [newSession], solves: [newSolve],
  academyProgress: [], academyAssessments: [], trainerCatalog: incoming,
})

beforeEach(async () => {
  localStorage.clear()
  localStorage.setItem(legacyKey, JSON.stringify(legacy))
  await db.open()
  await db.sessions.add(oldSession)
  await db.solves.add(oldSolve)
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await db.delete()
})

describe('atomic v4 restore (Dexie / IndexedDB)', () => {
  it('seeds a new IndexedDB from legacy storage on first open', async () => {
    expect(await db.trainerCatalog.count()).toBe(1)
    localStorage.removeItem(legacyKey)
    expect(await readTrainerCatalog()).toEqual(legacy)
  })

  it('migrates the catalog when upgrading an existing v2 database without changing its practice data', async () => {
    await db.delete()
    const v2 = new Dexie(db.name)
    v2.version(2).stores({
      sessions: 'id, order', solves: 'id, sessionId, [sessionId+createdAt], createdAt',
      algProgress: 'caseId, status', trainerResults: 'id, caseId, createdAt',
      academyProgress: 'lessonId, status, updatedAt', academyAssessments: 'id, lessonId, createdAt',
    })
    try {
      await v2.table('sessions').add(oldSession)
      await v2.table('solves').add(oldSolve)
    } finally {
      v2.close()
    }
    await db.open()
    const exported = await exportAll()
    expect(await db.trainerCatalog.count()).toBe(1)
    expect(exported.sessions).toEqual([oldSession])
    expect(exported.solves).toEqual([oldSolve])
    expect(exported.trainerCatalog).toEqual(legacy)
    expect(localStorage.getItem(legacyKey)).toBe(JSON.stringify(legacy))
  })

  it.each(['replace', 'merge'] as const)('rolls back every write when saving the catalog fails in %s mode', async (mode) => {
    const table = db.trainerCatalog
    const put = table.put.bind(table)
    const failure = new DOMException('Storage full', 'QuotaExceededError')
    const catalogWrite = vi.spyOn(table, 'put').mockImplementationOnce((record) => {
      // Fail after the catalog put itself, so this also detects a catalog write outside the transaction.
      return put(record).then(() => { throw failure })
    })
    await expect(importFile(v4, mode)).rejects.toThrow('Storage full')
    expect(catalogWrite).toHaveBeenCalledOnce()
    const exported = await exportAll()
    expect(exported.sessions).toEqual([oldSession])
    expect(exported.solves).toEqual([oldSolve])
    expect(exported.trainerCatalog).toEqual(legacy)
    expect(localStorage.getItem(legacyKey)).toBe(JSON.stringify(legacy))
  })

  it('merges the imported catalog into the current catalog without overwriting the current layout', async () => {
    await expect(importFile(v4, 'merge')).resolves.toEqual({ sessions: 1, solves: 1 })
    const exported = await exportAll()
    expect(exported.sessions).toHaveLength(2)
    expect(exported.solves).toHaveLength(2)
    expect(exported.trainerCatalog).toEqual({ ...legacy, favorites: [...legacy.favorites, ...incoming.favorites] })
  })

  it('does not replace the catalog when restoring a backup older than v4', async () => {
    const { trainerCatalog: _catalog, ...backup } = JSON.parse(v4)
    await importFile(JSON.stringify({ ...backup, version: 3 }), 'replace')
    expect(await readTrainerCatalog()).toEqual(legacy)
  })

  it('replaces both practice data and the catalog even if legacy localStorage writes fail', async () => {
    const storage = localStorage
    vi.stubGlobal('localStorage', {
      getItem: storage.getItem.bind(storage),
      setItem: () => { throw new DOMException('Storage full', 'QuotaExceededError') },
    })
    await expect(importFile(v4, 'replace')).resolves.toEqual({ sessions: 1, solves: 1 })
    const exported = await exportAll()
    expect(exported.sessions).toEqual([newSession])
    expect(exported.solves).toEqual([newSolve])
    expect(exported.trainerCatalog).toEqual(incoming)
    expect(localStorage.getItem(legacyKey)).toBe(JSON.stringify(legacy))
  })
})
