import { describe, expect, it } from 'vitest'
import { DEFAULT_STATS_BLOCKS, MAX_CARDS, MODULE_OPTIONS, defaultLayout, findZone, layoutCount, sanitizeLayout, sanitizeStatsBlocks } from './timerModules'
describe('timer module preferences', () => {
  it('exposes six card types and defaults to three bottom cards', () => {
    expect(MODULE_OPTIONS.map((option) => option.label)).toEqual(['Solves', 'Stats', 'Scramble', 'Consistency', 'Time Graph', 'Time Distribution'])
    expect(sanitizeLayout(undefined)).toEqual(defaultLayout())
    expect(defaultLayout().bottom.map((card) => card.type)).toEqual(['solves', 'stats', 'scramble'])
  })
  it('migrates legacy three-slot modules into the bottom zone', () => {
    expect(sanitizeLayout(undefined, ['time-graph', 'bad', 'none'])).toEqual({ left: [], bottom: [{ id: 'time-graph-0', type: 'time-graph' }, { id: 'stats-1', type: 'stats' }], right: [] })
  })
  it('drops invalid/duplicate cards and caps zones and totals', () => {
    const card = (id: string) => ({ id, type: 'stats' })
    const layout = sanitizeLayout({ left: [card('a'), card('a'), { id: 'b', type: 'bad' }, { id: 'bad id!', type: 'stats' }, card('c'), card('d'), card('e')], bottom: [card('f'), card('g'), card('h')], right: [card('i')] })
    expect(layout.left.map((c) => c.id)).toEqual(['a', 'c', 'd'])
    expect(layoutCount(layout)).toBe(MAX_CARDS)
    expect(layout.right).toEqual([])
    expect(findZone(layout, 'g')).toBe('bottom')
  })
  it('defaults to seven metrics without removing customized ao12 blocks', () => {
    expect(DEFAULT_STATS_BLOCKS).toHaveLength(7)
    expect(DEFAULT_STATS_BLOCKS.filter((block) => block.statType === 'average').map((block) => [block.averageCount, block.sortBy])).toEqual([[3, 'current'], [5, 'current'], [3, 'best'], [5, 'best']])
    const blocks = ['current', 'best'].map((sortBy) => ({ ...DEFAULT_STATS_BLOCKS[3], averageCount: 12, sortBy }))
    expect(sanitizeStatsBlocks(blocks)).toEqual(blocks)
  })
  it('restores missing blocks and bounds layouts to one through sixteen', () => {
    expect(sanitizeStatsBlocks([])).toEqual(DEFAULT_STATS_BLOCKS)
    expect(sanitizeStatsBlocks(null)).not.toBe(DEFAULT_STATS_BLOCKS)
    expect(sanitizeStatsBlocks(Array(20).fill({}))).toHaveLength(16)
  })
  it('rejects invalid colors/counts/types and preserves legitimate customization', () => {
    expect(sanitizeStatsBlocks([{ statType: 'single', sortBy: 'current', averageCount: Infinity, color: '__proto__' }])[0]).toEqual({ statType: 'single', sortBy: 'best', averageCount: 5, session: true, color: 'text' })
    const block = { statType: 'average', sortBy: 'worst', averageCount: 10000, session: false, color: 'purple' }
    expect(sanitizeStatsBlocks([block])).toEqual([block])
    expect(sanitizeStatsBlocks([{ averageCount: 0 }])[0].averageCount).toBe(0)
    expect(sanitizeStatsBlocks([{ averageCount: 2 }])[0].averageCount).toBe(5)
  })
})
