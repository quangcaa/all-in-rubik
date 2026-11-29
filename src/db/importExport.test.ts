import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, exportPreferences, useSettings } from '../store/settings'
import { exportAll, importFile } from './importExport'

const mocks = vi.hoisted(() => {
  const table = () => ({ toArray: vi.fn(async () => []), clear: vi.fn(), bulkPut: vi.fn() })
  return { sessions: table(), solves: table(), algProgress: table(), trainerResults: table(), transaction: vi.fn(async (_mode, _tables, callback: () => Promise<void>) => callback()) }
})
vi.mock('./db', () => ({ db: mocks, uid: () => 'new-id' }))
beforeEach(() => {
  vi.clearAllMocks()
  useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'selected' })
})
const backup = (version = 1) => ({ app: 'all-in-rubik', version, sessions: [], solves: [], algProgress: [], trainerResults: [] })

describe('backup preferences compatibility', () => {
  it('exports v2 preferences without selected session or methods', async () => {
    useSettings.getState().set('theme', 'system')
    const result = await exportAll()
    expect(result.version).toBe(2)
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
