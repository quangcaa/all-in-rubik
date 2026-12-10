import type { Penalty, Solve } from './types'

/** Thời gian hiệu lực của một lần giải (ms). DNF trả về Infinity. */
export function effectiveTime(s: Pick<Solve, 'time' | 'penalty'>): number {
  if (s.penalty === 'DNF') return Infinity
  return s.penalty === '+2' ? s.time + 2000 : s.time
}

/** Định dạng ms thành chuỗi kiểu 1:02.34. Infinity → DNF, NaN/null → '-'. */
export function formatTime(ms: number | null | undefined, precision: 2 | 3 = 2): string {
  if (ms == null || Number.isNaN(ms)) return '-'
  if (ms === Infinity) return 'DNF'
  // Làm tròn xuống như WCA (cắt bớt, không làm tròn lên)
  const unit = precision === 3 ? 1 : 10
  const t = Math.floor(ms / unit) * unit
  const totalSec = Math.floor(t / 1000)
  const frac = String(t % 1000).padStart(3, '0').slice(0, precision)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${frac}`
  if (m > 0) return `${m}:${String(s).padStart(2, '0')}.${frac}`
  return `${s}.${frac}`
}

/** Averages/means round to the nearest displayed unit; singles remain truncated. */
export function formatAverage(ms: number | null | undefined, precision: 2 | 3 = 2): string {
  if (ms == null || !Number.isFinite(ms)) return formatTime(ms, precision)
  const unit = precision === 3 ? 1 : 10
  return formatTime(Math.round(ms / unit) * unit, precision)
}

export function formatSolve(s: Pick<Solve, 'time' | 'penalty'>, precision: 2 | 3 = 2): string {
  if (s.penalty === 'DNF') return s.time > 0 ? `DNF(${formatTime(s.time, precision)})` : 'DNF'
  if (s.penalty === '+2') return `${formatTime(s.time + 2000, precision)}+`
  return formatTime(s.time, precision)
}

/**
 * Phân tích thời gian nhập tay. Hỗ trợ:
 * - "12.34", "1:02.34", "1:02:03.45"
 * - "1234" (kiểu csTimer: 2 số cuối là phần trăm giây) → 12.34
 * - "DNF", "12.34+" (+2)
 */
export function parseTimeInput(raw: string, requireDecimal = false): { time: number; penalty: Penalty } | null {
  const str = raw.trim().toUpperCase()
  if (!str) return null
  if (str === 'DNF') return { time: 0, penalty: 'DNF' }
  let penalty: Penalty = 'none'
  let body = str
  if (body.endsWith('+')) {
    penalty = '+2'
    body = body.slice(0, -1)
  }
  if (requireDecimal && !/^\d+(?::\d+){0,2}\.\d+$/.test(body)) return null
  if (/^\d+$/.test(body)) {
    // csTimer typing: 1234 → 12.34, 10234 → 1:02.34
    const digits = body.padStart(3, '0')
    const cs = Number(digits.slice(-2))
    const rest = digits.slice(0, -2)
    const sec = Number(rest.slice(-2))
    const min = Number(rest.slice(0, -2) || '0')
    const time = (min * 60 + sec) * 1000 + cs * 10
    return time > 0 ? { time: penalty === '+2' ? Math.max(0, time - 2000) : time, penalty } : null
  }
  const parts = body.split(':')
  if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null
  let seconds = 0
  for (const p of parts) seconds = seconds * 60 + Number(p)
  const time = Math.round(seconds * 1000)
  if (time <= 0) return null
  return { time: penalty === '+2' ? Math.max(0, time - 2000) : time, penalty }
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'medium' })
}
