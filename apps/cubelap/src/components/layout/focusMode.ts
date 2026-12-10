import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface FocusMode {
  focus: boolean
  manualFocus: boolean
  setFocus: (focus: boolean) => void
  setManualFocus: (manualFocus: boolean) => void
}

export const useFocusMode = create<FocusMode>()(persist((set) => ({
  focus: false,
  manualFocus: false,
  setFocus: (focus) => set({ focus }),
  setManualFocus: (manualFocus) => set({ manualFocus }),
}), {
  name: 'air-focus-mode',
  partialize: ({ manualFocus }) => ({ manualFocus }),
}))
