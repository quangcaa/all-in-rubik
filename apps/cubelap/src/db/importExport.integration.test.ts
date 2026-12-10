// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, readTrainerCatalog } from './db'
import { exportAll, exportCubeLoreProgress, importFile } from './importExport'
import type { AcademyAssessment, AcademyProgress, AlgProgress, Session, Solve, TrainerResult } from '@rubik/shared/lib/types'

const legacyKey = 'air-trainer-catalog'
const custom = { id: 'trainer-custom-one', name: 'Custom One', group: 'trainer-custom', set: 'oll' as const, algs: ['R U'] }
const legacy = { view: 'list' as const, favorites: ['pll-t', custom.id], custom: [custom] }
const incoming = { view: 'grid' as const, favorites: ['oll-1'], custom: [] }
const oldSession: Session = { id: 'old', name: 'Old', event: '333', order: 1, createdAt: 10 }
const oldSolve: Solve = { id: 'old-solve', sessionId: 'old', time: 1000, penalty: 'none', scramble: 'R', createdAt: 11 }
const newSession: Session = { ...oldSession, id: 'new', name: 'New' }
const newSolve: Solve = { ...oldSolve, id: 'new-solve', sessionId: newSession.id }
const alg: AlgProgress = { caseId: 'oll-1', status: 'learned', chosenAlg: 0, customAlg: "R U R'" }
const result: TrainerResult = { id: 'result', caseId: alg.caseId, time: 1000, createdAt: 12, mode: 'timed' }
const lesson: AcademyProgress = { lessonId: 'pieces', contentVersion: 1, status: 'passed', answers: { edge: 1, layer: 1 }, updatedAt: 10 }
const attempt: AcademyAssessment = { id: 'a1', lessonId: lesson.lessonId, contentVersion: 1, answers: lesson.answers, score: 2, total: 2, passed: true, createdAt: 10 }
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

describe('CubeLap backup and legacy restore (Dexie / IndexedDB)', () => {
  it('seeds a new IndexedDB from legacy storage on first open', async () => {
    expect(await db.trainerCatalog.count()).toBe(1)
    localStorage.removeItem(legacyKey)
    expect(await readTrainerCatalog()).toEqual(legacy)
  })

  it('exports CubeLore v1 progress from an existing v2 database without changing its data or the CubeLap backup', async () => {
    expect(db.name).toBe('all-in-rubik')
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
      await v2.table('algProgress').add(alg)
      await v2.table('trainerResults').add(result)
      await v2.table('academyProgress').add(lesson)
      await v2.table('academyAssessments').add(attempt)
    } finally {
      v2.close()
    }
    await db.open()
    expect(db.verno).toBe(3)
    const progress = await exportCubeLoreProgress()
    expect(JSON.parse(JSON.stringify(progress))).toEqual({
      app: 'cubelore', version: 1, exportedAt: expect.any(Number),
      algProgress: [alg], academyProgress: [lesson], academyAssessments: [attempt],
    })
    await expect(importFile(JSON.stringify(progress), 'replace')).rejects.toThrow('Unrecognized file format')
    expect(await db.table('academyProgress').toArray()).toEqual([lesson])
    expect(await db.table('academyAssessments').toArray()).toEqual([attempt])
    const exported = await exportAll()
    expect(exported).not.toHaveProperty('academyProgress')
    expect(exported).not.toHaveProperty('academyAssessments')
    expect(await db.trainerCatalog.count()).toBe(1)
    expect(exported.sessions).toEqual([oldSession])
    expect(exported.solves).toEqual([oldSolve])
    expect(exported.algProgress).toEqual([alg])
    expect(exported.trainerResults).toEqual([result])
    expect(exported.trainerCatalog).toEqual(legacy)
    expect(localStorage.getItem(legacyKey)).toBe(JSON.stringify(legacy))
  })

  it.each(['merge', 'replace'] as const)('preserves both Academy tables when importing every supported version in %s mode', async (mode) => {
    const progress = db.table('academyProgress')
    const assessments = db.table('academyAssessments')
    await progress.add(lesson)
    await assessments.add(attempt)
    for (const [app, version] of [['all-in-rubik', 1], ['all-in-rubik', 2], ['all-in-rubik', 3], ['all-in-rubik', 4], ['cubelap', 1]] as const) {
      const file = { ...JSON.parse(v4), app, version, academyProgress: null, academyAssessments: { bad: true } }
      await expect(importFile(JSON.stringify(file), mode)).resolves.toEqual({ sessions: 1, solves: 1 })
      expect(await progress.toArray()).toEqual([lesson])
      expect(await assessments.toArray()).toEqual([attempt])
    }
  })

  it.each(['merge', 'replace'] as const)('does not write valid legacy v4 Academy records in %s mode', async (mode) => {
    const progress = db.table('academyProgress')
    const assessments = db.table('academyAssessments')
    await progress.add(lesson)
    await assessments.add(attempt)
    const file = {
      ...JSON.parse(v4),
      academyProgress: [{ ...lesson, updatedAt: lesson.updatedAt + 1 } satisfies AcademyProgress],
      academyAssessments: [{ ...attempt, id: 'imported-attempt' } satisfies AcademyAssessment],
    }
    await expect(importFile(JSON.stringify(file), mode)).resolves.toEqual({ sessions: 1, solves: 1 })
    expect(await progress.toArray()).toEqual([lesson])
    expect(await assessments.toArray()).toEqual([attempt])
  })

  it('round-trips CubeLap data including progress and Trainer results', async () => {
    await db.algProgress.add(alg)
    await db.trainerResults.add(result)
    const exported = await exportAll()
    expect(exported).toMatchObject({ app: 'cubelap', version: 1, algProgress: [alg], trainerResults: [result] })
    await importFile(v4, 'replace')
    await importFile(JSON.stringify(exported), 'replace')
    expect(await exportAll()).toEqual({ ...exported, exportedAt: expect.any(Number) })
  })

  it('keeps csTimer replace limited to sessions and solves', async () => {
    await db.algProgress.add(alg)
    await db.trainerResults.add(result)
    await db.table('academyProgress').add(lesson)
    await db.table('academyAssessments').add(attempt)
    const file = { session1: [[[2000, 1200], 'R', 'comment', 18]] }
    await expect(importFile(JSON.stringify(file), 'replace')).resolves.toEqual({ sessions: 1, solves: 1 })
    expect(await exportAll()).toMatchObject({
      sessions: [expect.objectContaining({ name: 'csTimer: 1' })],
      solves: [expect.objectContaining({ time: 1200, penalty: '+2', createdAt: 18000 })],
      algProgress: [alg], trainerResults: [result], trainerCatalog: legacy,
    })
    expect(await db.table('academyProgress').toArray()).toEqual([lesson])
    expect(await db.table('academyAssessments').toArray()).toEqual([attempt])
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
