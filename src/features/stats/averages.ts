/**
 * Thống kê theo chuẩn WCA / csTimer.
 * Thời gian đầu vào là ms đã cộng phạt; DNF = Infinity.
 */

/** Số giá trị bị bỏ mỗi đầu cho aoN: ceil(5% × N). ao5/ao12 → 1, ao50 → 3, ao100 → 5. */
export function trimCount(n: number): number {
  if (n < 5) return 0
  return Math.ceil(n * 0.05)
}

/** Trung bình có cắt của một mảng gồm đúng n phần tử. */
export function trimmedAverage(times: number[]): number {
  const n = times.length
  if (n === 0) return NaN
  const k = trimCount(n)
  const sorted = [...times].sort((a, b) => a - b)
  const kept = sorted.slice(k, n - k)
  if (kept.some((t) => t === Infinity)) return Infinity
  return kept.reduce((a, b) => a + b, 0) / kept.length
}

/** Trung bình cộng thường (mo3). Có DNF thì kết quả DNF. */
export function mean(times: number[]): number {
  if (times.length === 0) return NaN
  if (times.some((t) => t === Infinity)) return Infinity
  return times.reduce((a, b) => a + b, 0) / times.length
}

/** Trung bình của n lần giải cuối. Chưa đủ n lần → NaN. */
export function currentAverage(times: number[], n: number): number {
  if (times.length < n) return NaN
  const last = times.slice(-n)
  return n === 3 ? mean(last) : trimmedAverage(last)
}

/**
 * Tất cả aoN trượt: kết quả[i] là trung bình của times[i-n+1..i], NaN nếu chưa đủ.
 * Dùng mảng sắp xếp + chèn/xoá nhị phân: O(len × n) thay vì O(len × n log n).
 */
export function rollingAverages(times: number[], n: number): number[] {
  const out = new Array<number>(times.length).fill(NaN)
  if (n <= 0 || times.length < n) return out
  const k = n === 3 ? 0 : trimCount(n)
  const window: number[] = []
  for (let i = 0; i < times.length; i++) {
    insertSorted(window, times[i])
    if (i >= n) removeSorted(window, times[i - n])
    if (i >= n - 1) {
      let sum = 0
      let dnf = false
      for (let j = k; j < n - k; j++) {
        const v = window[j]
        if (v === Infinity) {
          dnf = true
          break
        }
        sum += v
      }
      out[i] = dnf ? Infinity : sum / (n - 2 * k)
    }
  }
  return out
}

function lowerBound(arr: number[], v: number): number {
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (arr[mid] < v) lo = mid + 1
    else hi = mid
  }
  return lo
}

function insertSorted(arr: number[], v: number) {
  arr.splice(lowerBound(arr, v), 0, v)
}

function removeSorted(arr: number[], v: number) {
  const i = lowerBound(arr, v)
  if (i < arr.length && arr[i] === v) arr.splice(i, 1)
}

export interface AverageStat {
  n: number
  current: number
  best: number
  /** Chỉ số (trong mảng times) của lần giải cuối thuộc best average */
  bestIndex: number
}

export function averageStat(times: number[], n: number): AverageStat {
  const roll = rollingAverages(times, n)
  let best = NaN
  let bestIndex = -1
  for (let i = 0; i < roll.length; i++) {
    const v = roll[i]
    if (Number.isNaN(v)) continue
    if (Number.isNaN(best) || v < best) {
      best = v
      bestIndex = i
    }
  }
  return { n, current: roll.length ? roll[roll.length - 1] : NaN, best, bestIndex }
}

export interface SessionSummary {
  count: number
  solved: number
  best: number
  worst: number
  /** Trung bình mọi lần giải không DNF */
  mean: number
  /** Độ lệch chuẩn của các lần giải không DNF */
  stdDev: number
}

export function sessionSummary(times: number[]): SessionSummary {
  const ok = times.filter((t) => t !== Infinity)
  const m = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : NaN
  const variance = ok.length > 1 ? ok.reduce((a, b) => a + (b - m) ** 2, 0) / (ok.length - 1) : NaN
  return {
    count: times.length,
    solved: ok.length,
    best: ok.length ? Math.min(...ok) : NaN,
    worst: ok.length ? Math.max(...ok) : NaN,
    mean: m,
    stdDev: Math.sqrt(variance),
  }
}

/** Danh sách chỉ số các lần lập PB single (theo thứ tự thời gian). */
export function pbHistory(times: number[]): number[] {
  const result: number[] = []
  let best = Infinity
  times.forEach((t, i) => {
    if (t < best) {
      best = t
      result.push(i)
    }
  })
  return result
}
