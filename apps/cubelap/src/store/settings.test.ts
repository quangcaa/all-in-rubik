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
const { sanitizeStatsBlocks } = await import('./timerModules')
const legacyStatsBlocks = () => [
  { statType: 'single', sortBy: 'best', averageCount: 5, session: true, color: 'accent' },
  { statType: 'single', sortBy: 'worst', averageCount: 5, session: true, color: 'red' },
  { statType: 'mean', sortBy: 'current', averageCount: 0, session: true, color: 'text' },
  ...(['current', 'best'] as const).flatMap((sortBy) => [3, 5, 12].map((averageCount) => ({ statType: 'average', sortBy, averageCount, session: true, color: 'text' }))),
]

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
    useSettings.getState().set('timerLayout', { left: [{ id: 'g', type: 'time-graph' }], bottom: [], right: [{ id: 's', type: 'stats' }] })
    useSettings.getState().set('statsBlocks', [{ statType: 'average', sortBy: 'worst', averageCount: 50, session: false, color: 'blue' }])
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().timerLayout).toEqual({ left: [{ id: 'g', type: 'time-graph' }], bottom: [], right: [{ id: 's', type: 'stats' }] })
    expect(useSettings.getState().statsBlocks[0]).toMatchObject({ averageCount: 50, session: false, color: 'blue' })
    storage.set('air-settings', JSON.stringify({ version: 1, state: { timerModules: ['bogus', 'none'], statsBlocks: [] } }))
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().timerLayout.bottom.map((card) => card.type)).toEqual(['solves', 'scramble'])
    expect(useSettings.getState().statsBlocks).toEqual(DEFAULT_SETTINGS.statsBlocks)
    useSettings.getState().reset()
    expect(useSettings.getState().timerLayout).toEqual(DEFAULT_SETTINGS.timerLayout)
    expect(useSettings.getState().statsBlocks).toEqual(DEFAULT_SETTINGS.statsBlocks)
    expect(useSettings.getState().statsBlocks).not.toBe(DEFAULT_SETTINGS.statsBlocks)
  })
  it('upgrades only the exact persisted nine-block default to seven blocks', async () => {
    const blocks = legacyStatsBlocks()
    expect(sanitizeStatsBlocks(blocks)).toEqual(blocks)
    storage.set('air-settings', JSON.stringify({ version: 1, state: { statsBlocks: blocks, averages: [5, 12, 50], theme: 'light' } }))
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().statsBlocks).toEqual(DEFAULT_SETTINGS.statsBlocks)
    expect(useSettings.getState().statsBlocks).toHaveLength(7)
    expect(useSettings.getState().statsBlocks).not.toBe(DEFAULT_SETTINGS.statsBlocks)
    expect(useSettings.getState().averages).toEqual([5, 12, 50])
    expect(useSettings.getState().theme).toBe('light')
  })
  it.each([
    ['color', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 5 ? { ...block, color: 'blue' } : block)],
    ['scope', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 5 ? { ...block, session: false } : block)],
    ['count', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 3 ? { ...block, averageCount: 10 } : block)],
    ['result', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 5 ? { ...block, sortBy: 'worst' } : block)],
    ['type', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 3 ? { ...block, statType: 'mean' } : block)],
    ['order', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.toReversed()],
    ['removed block', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.slice(1)],
    ['added block', (blocks: ReturnType<typeof legacyStatsBlocks>) => [...blocks, { ...blocks[5] }]],
    ['ao12 only', (blocks: ReturnType<typeof legacyStatsBlocks>) => [blocks[5], blocks[8]]],
    ['missing field', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 5 ? { statType: block.statType, sortBy: block.sortBy, averageCount: block.averageCount, session: block.session } : block)],
    ['extra field', (blocks: ReturnType<typeof legacyStatsBlocks>) => blocks.map((block, i) => i === 5 ? { ...block, custom: true } : block)],
  ])('preserves persisted custom layouts with %s instead of migrating them', async (_name, customize) => {
    const blocks = customize(legacyStatsBlocks())
    storage.set('air-settings', JSON.stringify({ version: 1, state: { statsBlocks: blocks } }))
    await useSettings.persist.rehydrate()
    expect(useSettings.getState().statsBlocks).toEqual(sanitizeStatsBlocks(blocks))
    expect(useSettings.getState().statsBlocks.some((block) => block.statType === 'average' && block.averageCount === 12)).toBe(true)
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
