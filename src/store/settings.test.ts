import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = vi.hoisted(() => {
  const data = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  vi.stubGlobal('window', { localStorage })
  return data
})
const { DEFAULT_SETTINGS, useSettings } = await import('./settings')

describe('settings compatibility and reset', () => {
  beforeEach(() => {
    storage.clear()
    useSettings.setState({ ...DEFAULT_SETTINGS })
  })
  it('retains current behavior by default', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ theme: 'dark', inspection: true, holdTime: 300, precision: 2, zeroOutAfterSolve: false, confirmBeforeDelete: true, manualEntryRequireDecimal: false, timerSize: 100 })
  })
  it('resets preferences but preserves the selected session', () => {
    const { set, reset } = useSettings.getState()
    set('currentSessionId', 'selected-session')
    set('theme', 'light')
    set('timerSize', 140)
    set('zeroOutAfterSolve', true)
    set('confirmBeforeDelete', false)
    set('manualEntryRequireDecimal', true)
    reset()
    expect(useSettings.getState()).toMatchObject({ ...DEFAULT_SETTINGS, currentSessionId: 'selected-session' })
    expect(useSettings.getState().set).toBe(set)
  })
  it('hydrates version 1 preferences and fills new defaults', async () => {
    storage.set('air-settings', JSON.stringify({ version: 1, state: { theme: 'light', precision: 3, currentSessionId: 'old-session', averages: [50] } }))
    await useSettings.persist.rehydrate()
    expect(useSettings.getState()).toMatchObject({ theme: 'light', precision: 3, currentSessionId: 'old-session', averages: [50], timerSize: 100, zeroOutAfterSolve: false, confirmBeforeDelete: true, manualEntryRequireDecimal: false })
  })
  it('persists and sanitizes module layouts in version 1 without DB migration', async () => {
    useSettings.getState().set('timerModules', ['none', 'stats', 'stats'])
    useSettings.getState().set('statsBlocks', [{ statType: 'average', sortBy: 'worst', averageCount: 50, session: false, color: 'blue' }])
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().timerModules).toEqual(['none', 'stats', 'stats'])
    expect(useSettings.getState().statsBlocks[0]).toMatchObject({ averageCount: 50, session: false, color: 'blue' })
    storage.set('air-settings', JSON.stringify({ version: 1, state: { timerModules: ['bogus', 'none'], statsBlocks: [] } }))
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().timerModules).toEqual(['solves', 'none', 'scramble'])
    expect(useSettings.getState().statsBlocks).toEqual(DEFAULT_SETTINGS.statsBlocks)
    useSettings.getState().reset()
    expect(useSettings.getState().timerModules).toEqual(DEFAULT_SETTINGS.timerModules)
    expect(useSettings.getState().statsBlocks).toEqual(DEFAULT_SETTINGS.statsBlocks)
    expect(useSettings.getState().statsBlocks).not.toBe(DEFAULT_SETTINGS.statsBlocks)
  })
  it('persists every input mode without changing existing settings versions', async () => {
    for (const mode of ['timer', 'stackmat', 'smartcube', 'smarttimer', 'typing'] as const) {
      useSettings.getState().set('timerInput', mode)
      const saved = JSON.parse(storage.get('air-settings')!)
      expect(saved.version).toBe(1)
      expect(saved.state.timerInput).toBe(mode)
      await useSettings.persist.rehydrate()
      expect(useSettings.getState().timerInput).toBe(mode)
    }
  })
})
