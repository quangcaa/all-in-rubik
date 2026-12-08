/** Giá trị thời gian cập nhật mỗi frame, đọc qua useSyncExternalStore để chỉ phần hiển thị render lại */
export interface Clock {
  get: () => number
  subscribe: (listener: () => void) => () => void
}

export class ClockSource implements Clock {
  private value = 0
  private listeners = new Set<() => void>()
  get = () => this.value
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  set(value: number) {
    if (value === this.value) return
    this.value = value
    for (const listener of this.listeners) listener()
  }
}
