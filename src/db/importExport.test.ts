// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_TRAINER_CATALOG } from '../features/trainer/catalog'
import { DEFAULT_SETTINGS, exportPreferences, useSettings } from '../store/settings'
import { exportAll, importFile } from './importExport'
import { CFOP_STARTER, FOUNDATION } from '../features/learn/curriculum'

const mocks = vi.hoisted(() => {
  const table = () => ({ toArray: vi.fn(async () => []), clear: vi.fn(), bulkPut: vi.fn() })
  return { sessions: table(), solves: table(), algProgress: table(), trainerResults: table(), academyProgress: table(), academyAssessments: table(), trainerCatalog: { put: vi.fn() }, transaction: vi.fn(async (_mode, _tables, callback: () => Promise<unknown>) => callback()) }
})
vi.mock('./db', () => ({ db: mocks, uid: () => 'new-id', readTrainerCatalog: () => EMPTY_TRAINER_CATALOG, writeTrainerCatalog: mocks.trainerCatalog.put }))
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'selected' })
})
const backup = (version = 1) => ({ app: 'all-in-rubik', version, sessions: [], solves: [], algProgress: [], trainerResults: [] })

describe('Academy backup v3', () => {
  const progress = { lessonId: 'pieces', contentVersion: 1, status: 'passed', answers: { edge: 1, layer: 1 }, updatedAt: 10 }
  const assessment = { id: 'a1', lessonId: 'pieces', contentVersion: 1, answers: { edge: 1, layer: 1 }, score: 2, total: 2, passed: true, createdAt: 10 }
  it('exports and restores Academy records alongside legacy tables', async () => {
    mocks.academyProgress.toArray.mockResolvedValueOnce([progress] as never[])
    mocks.academyAssessments.toArray.mockResolvedValueOnce([assessment] as never[])
    const exported = await exportAll()
    expect(exported.academyProgress).toEqual([progress])
    expect(exported.academyAssessments).toEqual([assessment])
    await importFile(JSON.stringify(exported), 'replace')
    expect(mocks.academyProgress.clear).toHaveBeenCalledOnce()
    expect(mocks.academyProgress.bulkPut).toHaveBeenCalledWith([progress])
    expect(mocks.academyAssessments.bulkPut).toHaveBeenCalledWith([assessment])
  })
  it('restores an exported v1 history after a lesson update, alongside retired IDs', async () => {
    const retiredProgress = { ...progress, lessonId: 'retired-lesson', answers: { retiredQuestion: 4 } }
    const retiredAssessment = { ...assessment, id: 'retired-attempt', lessonId: 'retired-lesson', answers: { retiredQuestion: 4 }, score: 1, total: 1 }
    mocks.academyProgress.toArray.mockResolvedValueOnce([progress, retiredProgress] as never[])
    mocks.academyAssessments.toArray.mockResolvedValueOnce([assessment, retiredAssessment] as never[])
    const exported = await exportAll()
    const lesson = FOUNDATION[0]!
    const version = lesson.version
    try {
      lesson.version = 2
      for (const mode of ['merge', 'replace'] as const) {
        await importFile(JSON.stringify(exported), mode)
        expect(mocks.academyProgress.bulkPut).toHaveBeenLastCalledWith([progress, retiredProgress])
        expect(mocks.academyAssessments.bulkPut).toHaveBeenLastCalledWith([assessment, retiredAssessment])
      }
    } finally {
      lesson.version = version
    }
  })
  it.each([
    { academyProgress: [{ ...progress, lessonId: 'retired-lesson', answers: { q: -1 } }], academyAssessments: [] },
    { academyProgress: [{ ...progress, contentVersion: 2, updatedAt: -1 }], academyAssessments: [] },
    { academyProgress: [], academyAssessments: [{ ...assessment, lessonId: 'retired-lesson', passed: 'true' }] },
    { academyProgress: [], academyAssessments: [{ ...assessment, contentVersion: 2, score: 3 }] },
    { academyProgress: [{ ...progress, answers: {} }], academyAssessments: [] },
    { academyProgress: [progress, progress], academyAssessments: [] },
    { academyProgress: [], academyAssessments: [{ ...assessment, score: 0 }] },
    { academyProgress: [], academyAssessments: null },
    {},
  ])('rejects malformed v3 before replace touches any data', async (tables) => {
    await expect(importFile(JSON.stringify({ ...backup(3), ...tables }), 'replace')).rejects.toThrow()
    expect(mocks.transaction).not.toHaveBeenCalled()
    expect(mocks.sessions.clear).not.toHaveBeenCalled()
    expect(mocks.academyProgress.clear).not.toHaveBeenCalled()
  })
  it('roundtrips mixed Foundation, current CFOP, historical/future CFOP and retired records', async () => {
    const current = CFOP_STARTER.map((l) => ({ ...progress, lessonId: l.id, answers: Object.fromEntries(l.questions.map((q) => [q.id, q.correct])) }))
    const currentAttempts = current.map((p, i) => ({ ...assessment, id: `cfop-${i}`, lessonId: p.lessonId, answers: p.answers, score: 4, total: 4 }))
    const history = [
      { ...progress, lessonId: 'cfop-cross', contentVersion: 2, answers: { futureQuestion: 9 } },
      { ...progress, lessonId: 'retired-cfop', answers: { old: 2 } },
    ]
    const historyAttempts = [1, 2].map((version) => ({ ...assessment, id: `history-${version}`, lessonId: 'cfop-cross', contentVersion: version === 1 ? 2 : 3, answers: { historical: 9 }, score: 1, total: 1 }))
    const records = [progress, ...current.filter((p) => p.lessonId !== 'cfop-cross'), ...history]
    mocks.academyProgress.toArray.mockResolvedValueOnce(records as never[])
    mocks.academyAssessments.toArray.mockResolvedValueOnce([assessment, ...currentAttempts, ...historyAttempts] as never[])
    const exported = await exportAll()
    for (const mode of ['merge', 'replace'] as const) {
      await importFile(JSON.stringify(exported), mode)
      expect(mocks.academyProgress.bulkPut).toHaveBeenLastCalledWith(records)
      expect(mocks.academyAssessments.bulkPut).toHaveBeenLastCalledWith([assessment, ...currentAttempts, ...historyAttempts])
    }
  })
  it.each(CFOP_STARTER)('rejects invalid current $id answers/grades before destructive clear', async (lesson) => {
    const answers = Object.fromEntries(lesson.questions.map((q) => [q.id, q.correct]))
    const p = { ...progress, lessonId: lesson.id, answers }
    const a = { ...assessment, lessonId: lesson.id, answers, score: 4, total: 4 }
    for (const tables of [
      { academyProgress: [{ ...p, answers: { invented: 0 } }], academyAssessments: [] },
      { academyProgress: [{ ...p, answers: { ...answers, [lesson.questions[0]!.id]: 99 } }], academyAssessments: [] },
      { academyProgress: [p], academyAssessments: [{ ...a, score: 0 }] },
      { academyProgress: [{ ...p, answers: {} }], academyAssessments: [] },
    ]) {
      await expect(importFile(JSON.stringify({ ...backup(3), ...tables }), 'replace')).rejects.toThrow()
      expect(mocks.transaction).not.toHaveBeenCalled()
      for (const table of [mocks.sessions, mocks.solves, mocks.algProgress, mocks.trainerResults, mocks.academyProgress, mocks.academyAssessments]) expect(table.clear).not.toHaveBeenCalled()
    }
  })
  it('keeps Academy records when merging old backups, clears them for a full replace', async () => {
    await importFile(JSON.stringify(backup(1)), 'merge')
    expect(mocks.academyProgress.clear).not.toHaveBeenCalled()
    await importFile(JSON.stringify(backup(2)), 'replace')
    expect(mocks.academyProgress.clear).toHaveBeenCalledOnce()
    expect(mocks.academyAssessments.clear).toHaveBeenCalledOnce()
  })
})

describe('Trainer catalog backup', () => {
  const custom = { id: 'trainer-custom-one', name: 'Custom One', group: 'trainer-custom', set: 'oll' as const, algs: ['R U'], setup: "U' R'", stickering: 'full' }
  const incoming = { view: 'list' as const, favorites: [custom.id, 'oll-1'], custom: [custom] }
  const file = (trainerCatalog: unknown) => JSON.stringify({ ...backup(4), academyProgress: [], academyAssessments: [], trainerCatalog })

  it.each([null, { ...incoming, custom: [custom, custom] }, { ...incoming, custom: [{ ...custom, algs: [] }] }])('rejects malformed Trainer data before replacing tables', async (catalog) => {
    await expect(importFile(file(catalog), 'replace')).rejects.toThrow('Invalid Trainer catalog.')
    expect(mocks.transaction).not.toHaveBeenCalled()
    expect(mocks.trainerCatalog.put).not.toHaveBeenCalled()
  })
})

 describe('backup preferences compatibility', () => {
  it('exports v4 preferences without selected session or methods', async () => {
    useSettings.getState().set('theme', 'system')
    const result = await exportAll()
    expect(result.version).toBe(4)
    expect(result.academyProgress).toEqual([])
    expect(result.academyAssessments).toEqual([])
    expect(result.preferences?.preferences.theme).toBe('system')
    expect(result.preferences?.preferences).not.toHaveProperty('currentSessionId')
    expect(result.preferences?.preferences).not.toHaveProperty('set')
  })
  it('imports legacy v1 without changing preferences', async () => {
    useSettings.getState().set('theme', 'light')
    await importFile(JSON.stringify(backup()), 'merge')
    expect(useSettings.getState().theme).toBe('light')
    expect(mocks.sessions.clear).not.toHaveBeenCalled()
  })
  it('restores v2 preferences after the DB succeeds and preserves selection', async () => {
    const preferences = exportPreferences()
    preferences.preferences.theme = 'system'
    await importFile(JSON.stringify({ ...backup(2), preferences }), 'replace')
    expect(mocks.sessions.clear).toHaveBeenCalledOnce()
    expect(useSettings.getState().theme).toBe('system')
    expect(useSettings.getState().currentSessionId).toBe('selected')
  })
  it('validates preferences before replace can delete data', async () => {
    await expect(importFile(JSON.stringify({ ...backup(2), preferences: { app: 'wrong', version: 9 } }), 'replace')).rejects.toThrow()
    expect(mocks.transaction).not.toHaveBeenCalled()
    expect(mocks.sessions.clear).not.toHaveBeenCalled()
  })
  it.each([{ solves: undefined }, { solves: {} }, { algProgress: {} }, { trainerResults: null }])('rejects invalid backup tables before replacing data: %j', async (tables) => {
    await expect(importFile(JSON.stringify({ ...backup(2), ...tables }), 'replace')).rejects.toThrow('Invalid backup tables.')
    expect(mocks.transaction).not.toHaveBeenCalled()
    expect(mocks.sessions.clear).not.toHaveBeenCalled()
    expect(useSettings.getState().theme).toBe('dark')
  })
  it('does not change preferences if the DB transaction fails', async () => {
    mocks.transaction.mockRejectedValueOnce(new Error('DB unavailable'))
    const preferences = exportPreferences()
    preferences.preferences.theme = 'light'
    await expect(importFile(JSON.stringify({ ...backup(2), preferences }), 'merge')).rejects.toThrow('DB unavailable')
    expect(useSettings.getState().theme).toBe('dark')
  })
})
