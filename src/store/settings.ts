import { create } from 'zustand'
import { persist } from 'zustand/middleware'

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
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<Settings>),
      reset: () => set((state) => ({ ...DEFAULT_SETTINGS, averages: [...DEFAULT_SETTINGS.averages], currentSessionId: state.currentSessionId })),
    }),
    {
      name: 'air-settings',
      version: 1,
      merge: (persisted, current) => {
        const restored = { ...current, ...(persisted as Partial<Settings>) }
        if (restored.timerInput === 'stackmat') restored.timerInput = 'timer'
        return restored
      },
    },
  ),
)
