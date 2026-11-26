export const MODULE_OPTIONS = [
  { value: 'solves', label: 'Solves' }, { value: 'stats', label: 'Stats' },
  { value: 'last-solve', label: 'Last Solve' }, { value: 'scramble', label: 'Scramble' },
  { value: 'consistency', label: 'Consistency' }, { value: 'time-graph', label: 'Time Graph' },
  { value: 'time-distribution', label: 'Time Distribution' }, { value: 'none', label: 'None' },
] as const
export type TimerModule = typeof MODULE_OPTIONS[number]['value']
export const STAT_COLORS = { text: 'inherit', accent: 'var(--app-accent)', red: '#dc2626', orange: '#d97706', yellow: '#ca8a04', green: '#16a34a', blue: '#2563eb', purple: '#9333ea', pink: '#db2777' } as const
export interface StatsBlock {
  statType: 'single' | 'average' | 'mean'
  sortBy: 'current' | 'best' | 'worst'
  averageCount: number
  session: boolean
  color: keyof typeof STAT_COLORS
}
export const DEFAULT_MODULES: TimerModule[] = ['solves', 'stats', 'scramble']
export const DEFAULT_STATS_BLOCKS: StatsBlock[] = [
  { statType: 'single', sortBy: 'best', averageCount: 5, session: true, color: 'accent' },
  { statType: 'single', sortBy: 'worst', averageCount: 5, session: true, color: 'red' },
  { statType: 'mean', sortBy: 'current', averageCount: 0, session: true, color: 'text' },
  ...(['current', 'best'] as const).flatMap((sortBy) => [3, 5, 12].map((averageCount): StatsBlock => ({ statType: 'average', sortBy, averageCount, session: true, color: 'text' }))),
]
export function sanitizeModules(value: unknown): TimerModule[] {
  return DEFAULT_MODULES.map((fallback, i) => Array.isArray(value) && MODULE_OPTIONS.some((option) => option.value === value[i]) ? value[i] as TimerModule : fallback)
}
export function sanitizeStatsBlocks(value: unknown): StatsBlock[] {
  if (!Array.isArray(value) || !value.length) return DEFAULT_STATS_BLOCKS.map((block) => ({ ...block }))
  return value.slice(0, 16).map((item) => {
    const block = item && typeof item === 'object' ? item as Partial<StatsBlock> : {}
    const statType = block.statType === 'single' || block.statType === 'mean' ? block.statType : 'average'
    return {
      statType,
      sortBy: block.sortBy === 'worst' ? 'worst' : block.sortBy === 'best' || statType === 'single' ? 'best' : 'current',
      averageCount: Number.isInteger(block.averageCount) && (block.averageCount === 0 || (block.averageCount! >= 3 && block.averageCount! <= 10000)) ? block.averageCount! : 5,
      session: block.session !== false,
      color: typeof block.color === 'string' && Object.hasOwn(STAT_COLORS, block.color) ? block.color : 'text',
    }
  })
}
