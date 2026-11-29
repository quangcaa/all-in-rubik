import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_MODULES, DEFAULT_STATS_BLOCKS, sanitizeModules, sanitizeStatsBlocks, type TimerModule, type StatsBlock } from './timerModules'

export type Theme = 'dark' | 'light'
export type TimerInput = 'timer' | 'typing' | 'smartcube' | 'stackmat' | 'smarttimer'
export type ScramblePreview = '2D' | '3D' | 'off'

export interface Settings {
  theme: Theme
  language: 'vi' | 'en'
  inspection: boolean
  inspectionAlerts: boolean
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
  timerModules: TimerModule[]
  statsBlocks: StatsBlock[]
}

interface SettingsStore extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  language: 'en',
  inspection: true,
  inspectionAlerts: true,
  holdTime: 300,
  precision: 2,
  runningDisplay: 'full',
  timerInput: 'timer',
  scramblePreview: '2D',
  scrambleFontSize: 22,
  averages: [5, 12, 50, 100],
  currentSessionId: null,
  animationSpeed: 1,
  zeroOutAfterSolve: false,
  confirmBeforeDelete: true,
  manualEntryRequireDecimal: false,
  timerSize: 100,
  timerModules: [...DEFAULT_MODULES],
  statsBlocks: DEFAULT_STATS_BLOCKS.map((block) => ({ ...block })),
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
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: key === 'timerModules' ? sanitizeModules(value) : key === 'statsBlocks' ? sanitizeStatsBlocks(value) : value } as Partial<Settings>),
      reset: () => set((state) => ({ ...DEFAULT_SETTINGS, averages: [...DEFAULT_SETTINGS.averages], timerModules: [...DEFAULT_MODULES], statsBlocks: DEFAULT_STATS_BLOCKS.map((block) => ({ ...block })), currentSessionId: state.currentSessionId })),
    }),
    {
      name: 'air-settings',
      version: 1,
      merge: (persisted, current) => {
        const restored = { ...current, ...(persisted as Partial<Settings>) }
        restored.timerModules = sanitizeModules(restored.timerModules)
        restored.statsBlocks = sanitizeStatsBlocks(isLegacyDefaultStatsBlocks(restored.statsBlocks) ? DEFAULT_STATS_BLOCKS : restored.statsBlocks)
        if (restored.timerInput === 'stackmat') restored.timerInput = 'timer'
        return restored
      },
    },
  ),
)
