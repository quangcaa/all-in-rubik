import { create } from 'zustand'

/** Khi timer đang chạy thì ẩn header và các panel, giống csTimer */
export const useFocusMode = create<{ focus: boolean; setFocus: (v: boolean) => void }>((set) => ({
  focus: false,
  setFocus: (focus) => set({ focus }),
}))
