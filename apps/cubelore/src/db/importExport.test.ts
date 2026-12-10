// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import type { PracticeAttempt } from '../features/trainer/practice'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AcademyAssessment, AcademyProgress, AlgProgress } from '@rubik/shared/lib/types'
import { db } from './db'
import { exportProgress, importProgress } from './importExport'

const formula: AlgProgress = { caseId: 'pll-ja', status: 'learned', chosenAlg: 1, customAlg: "R U R'" }
const lesson: AcademyProgress = { lessonId: 'retired-lesson', contentVersion: 1, status: 'passed', answers: { q: 0 }, updatedAt: 10 }
const assessment: AcademyAssessment = { id: 'attempt-1', lessonId: lesson.lessonId, contentVersion: 1, answers: { q: 0 }, score: 1, total: 1, passed: true, createdAt: 10 }
const payload = { algProgress: [formula], academyProgress: [lesson], academyAssessments: [assessment] }
const backup = { app: 'cubelore', version: 1, exportedAt: 10, ...payload }
const attempt: PracticeAttempt = { id: 'practice-1', caseId: 'pll-ja', set: 'pll', durationMs: 1342, createdAt: 10 }

beforeEach(async () => { await db.open() })
afterEach(async () => { await db.delete() })

describe('CubeLore progress backups', () => {
  it('exports and restores all four tables in the independent format', async () => {
    await db.algProgress.add(formula)
    await db.academyProgress.add(lesson)
    await db.academyAssessments.add(assessment)
    await db.practiceAttempts.add(attempt)
    const data = await exportProgress()
    expect(db.name).toBe('cubelore')
    expect(db.tables.map(({ name }) => name)).toEqual(['algProgress', 'academyProgress', 'academyAssessments', 'practiceAttempts'])
    expect(data).toEqual({ ...backup, exportedAt: expect.any(Number), practiceAttempts: [attempt] })
    await db.delete()
    await db.open()
    await expect(importProgress(JSON.stringify(data))).resolves.toEqual({ formulas: 1, lessons: 1, assessments: 1, attempts: 1 })
    expect(await exportProgress()).toEqual({ ...data, exportedAt: expect.any(Number) })
  })

  it('adds the practice table to v1 without modifying existing progress', async () => {
    await db.delete()
    const v1 = new Dexie('cubelore')
    v1.version(1).stores({ algProgress: 'caseId, status', academyProgress: 'lessonId, status, updatedAt', academyAssessments: 'id, lessonId, createdAt' })
    await v1.table('algProgress').add(formula)
    await v1.table('academyProgress').add(lesson)
    await v1.table('academyAssessments').add(assessment)
    v1.close()
    await db.open()
    expect(await exportProgress()).toEqual({ ...backup, exportedAt: expect.any(Number) })
    await db.practiceAttempts.add(attempt)
    await importProgress(JSON.stringify(backup))
    expect(await db.practiceAttempts.toArray()).toEqual([attempt])
  })

  it('merges a v4 backup by key and ignores unrelated legacy data', async () => {
    const keep: AlgProgress = { caseId: 'pll-jb', status: 'learning', chosenAlg: 0 }
    await db.algProgress.bulkPut([{ ...formula, status: 'unknown' }, keep])
    const legacy = {
      ...backup, app: 'all-in-rubik', version: 4,
      sessions: [], solves: [], trainerResults: [{ id: 'skip' }], trainerCatalog: null, preferences: { theme: 'dark' },
    }
    await importProgress(JSON.stringify(legacy))
    expect(await exportProgress()).toEqual({
      ...backup,
      algProgress: [formula, keep],
      exportedAt: expect.any(Number),
    })
  })

  it('round-trips bookmarks and drops false bookmark flags', async () => {
    const starred: AlgProgress = { caseId: 'pll-jb', status: 'unknown', chosenAlg: 0, bookmarked: true }
    const plain = { caseId: 'pll-t', status: 'learning', chosenAlg: 0, bookmarked: false }
    await importProgress(JSON.stringify({ ...backup, algProgress: [starred, plain] }))
    expect(await db.algProgress.toArray()).toEqual([starred, { caseId: 'pll-t', status: 'learning', chosenAlg: 0 }])
  })

  it('rolls back writes to other tables when an assessment cannot be saved', async () => {
    const rejectAssessment = (): never => { throw new Error('write failed') }
    db.academyAssessments.hook('creating', rejectAssessment)
    try {
      await expect(importProgress(JSON.stringify(backup))).rejects.toThrow('write failed')
      expect(await db.algProgress.count()).toBe(0)
      expect(await db.academyProgress.count()).toBe(0)
    } finally {
      db.academyAssessments.hook('creating').unsubscribe(rejectAssessment)
    }
  })

  const invalidBackups: [string, () => string][] = [
    ['invalid JSON', () => '{'],
    ['foreign app', () => JSON.stringify({ ...backup, app: 'cubelap' })],
    ['unknown version', () => JSON.stringify({ ...backup, version: 2 })],
    ['pre-v4 backup', () => JSON.stringify({ ...backup, app: 'all-in-rubik', version: 3 })],
    ['missing formula table', () => JSON.stringify({ ...backup, algProgress: undefined })],
    ['invalid formula row', () => JSON.stringify({ ...backup, algProgress: [{ ...formula, caseId: ' ' }] })],
    ['unknown formula status', () => JSON.stringify({ ...backup, algProgress: [{ ...formula, status: 'done' }] })],
    ['negative chosen index', () => JSON.stringify({ ...backup, algProgress: [{ ...formula, chosenAlg: -1 }] })],
    ['fractional chosen index', () => JSON.stringify({ ...backup, algProgress: [{ ...formula, chosenAlg: 1.5 }] })],
    ['non-string custom formula', () => JSON.stringify({ ...backup, algProgress: [{ ...formula, customAlg: [] }] })],
    ['non-boolean bookmark', () => JSON.stringify({ ...backup, algProgress: [{ ...formula, bookmarked: 'yes' }] })],
    ['duplicate formula key', () => JSON.stringify({ ...backup, algProgress: [formula, formula] })],
    ['invalid Academy progress', () => JSON.stringify({ ...backup, academyProgress: [{ ...lesson, updatedAt: -1 }] })],
    ['invalid practice table', () => JSON.stringify({ ...backup, practiceAttempts: null })],
    ['duplicate practice ID', () => JSON.stringify({ ...backup, practiceAttempts: [attempt, attempt] })],
    ['unknown practice case', () => JSON.stringify({ ...backup, practiceAttempts: [{ ...attempt, caseId: 'unknown' }] })],
    ['mismatched practice set', () => JSON.stringify({ ...backup, practiceAttempts: [{ ...attempt, set: 'oll' }] })],
    ['invalid practice duration', () => JSON.stringify({ ...backup, practiceAttempts: [{ ...attempt, durationMs: 0 }] })],
    ['invalid practice timestamp', () => JSON.stringify({ ...backup, practiceAttempts: [{ ...attempt, createdAt: -1 }] })],
    ['invalid legacy Academy assessment', () => JSON.stringify({ ...backup, app: 'all-in-rubik', version: 4, academyAssessments: [{ ...assessment, score: 0 }] })],
  ]

  it.each(invalidBackups)('rejects %s without changing any local progress', async (_, input) => {
    const keep = { ...formula, status: 'unknown' as const }
    await db.algProgress.put(keep)
    await expect(importProgress(input())).rejects.toThrow()
    expect(await exportProgress()).toEqual({ ...backup, algProgress: [keep], academyProgress: [], academyAssessments: [], exportedAt: expect.any(Number) })
  })
})
