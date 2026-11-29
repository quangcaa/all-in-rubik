import { describe, expect, it } from 'vitest'
import { DEFAULT_MODULES, DEFAULT_STATS_BLOCKS, MODULE_OPTIONS, sanitizeModules, sanitizeStatsBlocks } from './timerModules'
describe('timer module preferences', () => {
  it('exposes all eight choices and keeps original defaults', () => {
    expect(MODULE_OPTIONS.map((option) => option.label)).toEqual(['Solves', 'Stats', 'Last Solve', 'Scramble', 'Consistency', 'Time Graph', 'Time Distribution', 'None'])
    expect(sanitizeModules(undefined)).toEqual(['solves', 'stats', 'scramble'])
  })
  it('allows duplicate modules, sanitizes per slot and fixes slot count', () => {
    expect(sanitizeModules(['none', 'none', 'none', 'stats'])).toEqual(['none', 'none', 'none'])
    expect(sanitizeModules(['time-graph', 'bad'])).toEqual(['time-graph', DEFAULT_MODULES[1], DEFAULT_MODULES[2]])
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
