export const MODULE_OPTIONS = [
  { value: 'solves', label: 'Solves' }, { value: 'stats', label: 'Stats' },
  { value: 'scramble', label: 'Scramble' },
  { value: 'consistency', label: 'Consistency' }, { value: 'time-graph', label: 'Time Graph' },
  { value: 'time-distribution', label: 'Time Distribution' },
] as const
export type TimerModule = typeof MODULE_OPTIONS[number]['value']
export const TIMER_ZONES = ['left', 'bottom', 'right'] as const
export type TimerZone = typeof TIMER_ZONES[number]
export const ZONE_LABELS: Record<TimerZone, string> = { left: 'Left', bottom: 'Bottom', right: 'Right' }
export interface TimerCard { id: string; type: TimerModule }
export type TimerLayout = Record<TimerZone, TimerCard[]>
export const MAX_CARDS = 6
export const MAX_ZONE_CARDS = 3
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
  ...(['current', 'best'] as const).flatMap((sortBy) => [3, 5].map((averageCount): StatsBlock => ({ statType: 'average', sortBy, averageCount, session: true, color: 'text' }))),
]

export const isTimerModule = (value: unknown): value is TimerModule => MODULE_OPTIONS.some((option) => option.value === value)
export const moduleLabel = (type: TimerModule) => MODULE_OPTIONS.find((option) => option.value === type)!.label
export const newCardId = (type: TimerModule) => `${type}-${Math.random().toString(36).slice(2, 8)}`
export const defaultLayout = (): TimerLayout => ({ left: [], bottom: DEFAULT_MODULES.map((type) => ({ id: type, type })), right: [] })
export const layoutCount = (layout: TimerLayout) => TIMER_ZONES.reduce((sum, zone) => sum + layout[zone].length, 0)
export const findZone = (layout: TimerLayout, id: string) => TIMER_ZONES.find((zone) => layout[zone].some((card) => card.id === id))

/** Chuẩn hoá layout: type hợp lệ, id duy nhất, ≤3 thẻ/vùng, ≤6 thẻ tổng. Thiếu layout thì migrate từ 3 slot `timerModules` cũ vào vùng dưới. */
export function sanitizeLayout(value: unknown, legacyModules?: unknown): TimerLayout {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    if (!Array.isArray(legacyModules)) return defaultLayout()
    const bottom = DEFAULT_MODULES.map((fallback, i) => legacyModules[i] === 'none' ? null : isTimerModule(legacyModules[i]) ? legacyModules[i] as TimerModule : fallback)
      .flatMap((type, i) => type ? [{ id: `${type}-${i}`, type }] : [])
    return { left: [], bottom, right: [] }
  }
  const source = value as Record<string, unknown>
  const seen = new Set<string>()
  let total = 0
  const result = { left: [], bottom: [], right: [] } as TimerLayout
  for (const zone of TIMER_ZONES) {
    const cards = Array.isArray(source[zone]) ? source[zone] as unknown[] : []
    for (const item of cards) {
      if (result[zone].length >= MAX_ZONE_CARDS || total >= MAX_CARDS) break
      const card = item && typeof item === 'object' ? item as Partial<TimerCard> : {}
      if (!isTimerModule(card.type) || typeof card.id !== 'string' || !/^[\w-]{1,40}$/.test(card.id) || seen.has(card.id)) continue
      seen.add(card.id)
      result[zone].push({ id: card.id, type: card.type })
      total++
    }
  }
  return result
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
