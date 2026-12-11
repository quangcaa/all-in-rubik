import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_STATS_BLOCKS, defaultLayout, sanitizeLayout, sanitizeStatsBlocks, type TimerLayout, type StatsBlock } from './timerModules'

export type Theme = 'dark' | 'light' | 'system'
export type TimerInput = 'timer' | 'typing' | 'smartcube' | 'stackmat' | 'smarttimer'
export type ScramblePreview = '2D' | '3D' | 'off'

export interface Settings {
  theme: Theme
  language: 'vi' | 'en'
  inspection: boolean
  inspectionAlerts: boolean
  inspectionDuration: number
  inspectionAlertMode: 'voice' | 'beep' | 'off'
  audioVolume: number
  stopKey: 'any' | 'space'
  escapeAction: 'cancel' | 'ignore'
  timerFont: 'competition' | 'mono' | 'sans'
  accentColor: string
  backgroundColor: string
  holdTime: number
  precision: 2 | 3
  runningDisplay: 'full' | 'seconds' | 'hidden'
  timerInput: TimerInput
  scramblePreview: ScramblePreview
  scrambleFontSize: number
  averages: number[]
  currentSessionId: string | null
  animationSpeed: number
  zeroOutAfterSolve: boolean
  confirmBeforeDelete: boolean
  manualEntryRequireDecimal: boolean
  timerSize: number
  timerLayout: TimerLayout
  statsBlocks: StatsBlock[]
}

interface SettingsStore extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark', language: 'en', inspection: true, inspectionAlerts: true,
  inspectionDuration: 15, inspectionAlertMode: 'voice', audioVolume: 100,
  stopKey: 'any', escapeAction: 'cancel', timerFont: 'competition', accentColor: '', backgroundColor: '',
  holdTime: 300, precision: 2, runningDisplay: 'full', timerInput: 'timer',
  scramblePreview: '2D', scrambleFontSize: 22, averages: [5, 12, 50, 100],
  currentSessionId: null, animationSpeed: 1, zeroOutAfterSolve: false,
  confirmBeforeDelete: true, manualEntryRequireDecimal: false, timerSize: 100,
  timerLayout: defaultLayout(), statsBlocks: DEFAULT_STATS_BLOCKS.map((block) => ({ ...block })),
}

const ENUMS: Partial<Record<keyof Settings, readonly unknown[]>> = {
  theme: ['dark', 'light', 'system'], language: ['vi', 'en'], precision: [2, 3],
  runningDisplay: ['full', 'seconds', 'hidden'], timerInput: ['timer', 'typing', 'smartcube', 'stackmat', 'smarttimer'],
  scramblePreview: ['2D', '3D', 'off'], inspectionAlertMode: ['voice', 'beep', 'off'],
  stopKey: ['any', 'space'], escapeAction: ['cancel', 'ignore'], timerFont: ['competition', 'mono', 'sans'],
}
const RANGES: Partial<Record<keyof Settings, readonly [number, number]>> = {
  holdTime: [0, 2000], scrambleFontSize: [14, 40], timerSize: [60, 140],
  inspectionDuration: [5, 60], audioVolume: [0, 100], animationSpeed: [0.25, 4],
}

export function sanitizePreferences(value: unknown): Omit<Settings, 'currentSessionId'> {
  const result = { ...DEFAULT_SETTINGS }
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    if (key === 'currentSessionId') continue
    const item = source[key]
    if (ENUMS[key]) {
      if (ENUMS[key]!.includes(item)) Object.assign(result, { [key]: item })
    } else if (RANGES[key]) {
      const [min, max] = RANGES[key]!
      if (typeof item === 'number' && Number.isFinite(item) && item >= min && item <= max && (key === 'animationSpeed' || Number.isInteger(item))) Object.assign(result, { [key]: item })
    } else if (key === 'accentColor' || key === 'backgroundColor') {
      if (typeof item === 'string' && (item === '' || /^#[0-9a-f]{6}$/i.test(item))) result[key] = item
    } else if (key === 'timerLayout') result.timerLayout = sanitizeLayout(item, source.timerModules)
    else if (key === 'statsBlocks') result.statsBlocks = sanitizeStatsBlocks(item)
    else if (key === 'averages') {
      result.averages = Array.isArray(item) && item.length > 0 && item.length <= 12 && item.every((n) => Number.isInteger(n) && n >= 3 && n <= 10000) ? [...new Set(item)] : [...DEFAULT_SETTINGS.averages]
    } else if (typeof DEFAULT_SETTINGS[key] === 'boolean' && typeof item === 'boolean') Object.assign(result, { [key]: item })
  }
  const { currentSessionId: _session, ...preferences } = result
  return preferences
}

export function exportPreferences() {
  return { app: 'all-in-rubik-preferences' as const, version: 1 as const, preferences: sanitizePreferences(useSettings.getState()) }
}

export function parsePreferences(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Invalid preferences file.')
  const file = value as Record<string, unknown>
  if (file.app !== 'all-in-rubik-preferences' || file.version !== 1 || !file.preferences || typeof file.preferences !== 'object' || Array.isArray(file.preferences)) throw new Error('Unsupported preferences format or version.')
  return sanitizePreferences(file.preferences)
}

const LEGACY_DEFAULT_STATS_BLOCKS: StatsBlock[] = [
  ...DEFAULT_STATS_BLOCKS.slice(0, 3),
  ...(['current', 'best'] as const).flatMap((sortBy) => [3, 5, 12].map((averageCount): StatsBlock => ({ statType: 'average', sortBy, averageCount, session: true, color: 'text' }))),
]
function isLegacyDefaultStatsBlocks(value: unknown): boolean {
  return Array.isArray(value) && value.length === LEGACY_DEFAULT_STATS_BLOCKS.length && value.every((block, index) => {
    const expected = LEGACY_DEFAULT_STATS_BLOCKS[index]
    return block !== null && typeof block === 'object' && Object.keys(block).length === Object.keys(expected).length &&
      (Object.keys(expected) as (keyof StatsBlock)[]).every((key) => block[key] === expected[key])
  })
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => {
        if (key === 'currentSessionId') set({ currentSessionId: value as string | null })
        else {
          const preferences = sanitizePreferences({ ...get(), [key]: value })
          set({ [key]: preferences[key as keyof typeof preferences] } as Partial<Settings>)
        }
      },
      reset: () => set(sanitizePreferences(DEFAULT_SETTINGS)),
    }),
    {
      name: 'air-settings', version: 1,
      merge: (persisted, current) => {
        const source = persisted && typeof persisted === 'object' ? persisted as Partial<Settings> : {}
        return { ...current, ...sanitizePreferences({ ...source, statsBlocks: isLegacyDefaultStatsBlocks(source.statsBlocks) ? DEFAULT_STATS_BLOCKS : source.statsBlocks }), currentSessionId: typeof source.currentSessionId === 'string' ? source.currentSessionId : null }
      },
    },
  ),
)
