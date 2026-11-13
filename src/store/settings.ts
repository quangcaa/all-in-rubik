import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'light'
export type TimerInput = 'timer' | 'typing' | 'smartcube'
export type ScramblePreview = '2D' | '3D' | 'off'

export interface Settings {
  theme: Theme
  language: 'vi' | 'en'
  /** Bật inspection 15 giây theo luật WCA */
  inspection: boolean
  /** Phát âm thanh/giọng cảnh báo 8s, 12s khi inspection */
  inspectionAlerts: boolean
  /** Thời gian giữ Space trước khi được phép bắt đầu (ms) */
  holdTime: number
  /** Số chữ số thập phân: 2 (0.01s) hoặc 3 (0.001s) */
  precision: 2 | 3
  /** Cách hiển thị khi timer đang chạy */
  runningDisplay: 'full' | 'seconds' | 'hidden'
  timerInput: TimerInput
  scramblePreview: ScramblePreview
  /** Font size của scramble (px) */
  scrambleFontSize: number
  /** Các ao hiển thị trong StatsPanel */
  averages: number[]
  currentSessionId: string | null
  /** Tốc độ animation cube 3D ở trang học */
  animationSpeed: number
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
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<Settings>),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    { name: 'air-settings', version: 1 },
  ),
)
