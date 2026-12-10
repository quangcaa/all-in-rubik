// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_TRAINER_CATALOG } from '../features/trainer/catalog'
import { DEFAULT_SETTINGS, exportPreferences, useSettings } from '../store/settings'
import { exportAll, importFile } from './importExport'

const mocks = vi.hoisted(() => {
  const table = () => ({ toArray: vi.fn(async () => []), clear: vi.fn(), bulkPut: vi.fn() })
  return { sessions: table(), solves: table(), algProgress: table(), trainerResults: table(), trainerCatalog: { put: vi.fn() }, transaction: vi.fn(async (_mode, _tables, callback: () => Promise<unknown>) => callback()) }
})
vi.mock('./db', () => ({ db: mocks, uid: () => 'new-id', readTrainerCatalog: () => EMPTY_TRAINER_CATALOG, writeTrainerCatalog: mocks.trainerCatalog.put }))
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'selected' })
})
const backup = (version = 1) => ({ app: 'all-in-rubik', version, sessions: [], solves: [], algProgress: [], trainerResults: [] })

describe('CubeLap backup', () => {
  it('exports only CubeLap data and includes portable preferences', async () => {
    useSettings.getState().set('theme', 'system')
    const result = await exportAll()
    expect(result).toEqual({
      app: 'cubelap', version: 1, exportedAt: expect.any(Number), sessions: [], solves: [], algProgress: [], trainerResults: [],
      trainerCatalog: EMPTY_TRAINER_CATALOG, preferences: exportPreferences(),
    })
    expect(result.preferences.preferences.theme).toBe('system')
    expect(result.preferences.preferences).not.toHaveProperty('currentSessionId')
    expect(result.preferences.preferences).not.toHaveProperty('set')
  })
  it.each([
    { ...backup(2), app: 'cubelap' },
    backup(5),
  ])('rejects unsupported formats before replacing data: %j', async (file) => {
    await expect(importFile(JSON.stringify(file), 'replace')).rejects.toThrow('Unsupported backup version.')
    expect(mocks.transaction).not.toHaveBeenCalled()
  })
  it('does not treat a CubeLore backup as a CubeLap backup', async () => {
    const file = { app: 'cubelore', version: 1, exportedAt: 1, algProgress: [], academyProgress: [], academyAssessments: [] }
    await expect(importFile(JSON.stringify(file), 'replace')).rejects.toThrow('Unrecognized file format')
    expect(mocks.transaction).not.toHaveBeenCalled()
  })
})

describe('Trainer catalog backup', () => {
  const custom = { id: 'trainer-custom-one', name: 'Custom One', group: 'trainer-custom', set: 'oll' as const, algs: ['R U'], setup: "U' R'", stickering: 'full' }
  const incoming = { view: 'list' as const, favorites: [custom.id, 'oll-1'], custom: [custom] }

  it.each([null, { ...incoming, custom: [custom, custom] }, { ...incoming, custom: [{ ...custom, algs: [] }] }])('rejects malformed Trainer data before replacing tables', async (trainerCatalog) => {
    for (const file of [{ ...backup(4), trainerCatalog }, { ...backup(), app: 'cubelap', trainerCatalog }]) {
      await expect(importFile(JSON.stringify(file), 'replace')).rejects.toThrow('Invalid Trainer catalog.')
    }
    expect(mocks.transaction).not.toHaveBeenCalled()
    expect(mocks.trainerCatalog.put).not.toHaveBeenCalled()
  })
})

describe('backup preferences compatibility', () => {
  it('imports legacy v1 without changing preferences', async () => {
    useSettings.getState().set('theme', 'light')
    await importFile(JSON.stringify(backup()), 'merge')
    expect(useSettings.getState().theme).toBe('light')
    expect(mocks.sessions.clear).not.toHaveBeenCalled()
  })
  it.each([backup(2), { ...backup(), app: 'cubelap', trainerCatalog: EMPTY_TRAINER_CATALOG }])('restores preferences after the DB succeeds and preserves selection: %j', async (file) => {
    const preferences = exportPreferences()
    preferences.preferences.theme = 'system'
    await importFile(JSON.stringify({ ...file, preferences }), 'replace')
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
