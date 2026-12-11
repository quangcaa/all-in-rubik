import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface FocusMode {
  manualFocus: boolean
  setManualFocus: (manualFocus: boolean) => void
}

export const useFocusMode = create<FocusMode>()(persist((set) => ({
  manualFocus: false,
  setManualFocus: (manualFocus) => set({ manualFocus }),
}), {
  name: 'air-focus-mode',
  partialize: ({ manualFocus }) => ({ manualFocus }),
}))
