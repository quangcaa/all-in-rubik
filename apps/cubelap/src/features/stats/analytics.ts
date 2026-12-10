import type { Solve } from '@rubik/shared/lib/types'
import { effectiveTime } from '@rubik/shared/lib/format'
import { pbHistory, rollingAverages, trimCount } from './averages'

export type StatsScope = 'all' | '100' | '500' | '7d' | '30d'
export const AVERAGE_SIZES = [3, 5, 12, 50, 100, 1000] as const
export const CHART_LIMIT = 1000
export const DAY_LIMIT = 366

export function localDay(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dayNumber(timestamp: number): number {
  const d = new Date(timestamp)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
}

export function filterSolves(solves: Solve[], scope: StatsScope, now = Date.now()): Solve[] {
  if (scope === 'all') return solves
  if (scope === '100' || scope === '500') return solves.slice(-Number(scope))
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (scope === '7d' ? 6 : 29))
  return solves.filter((solve) => solve.createdAt >= start.getTime() && solve.createdAt <= now)
}

export function percentile(sorted: number[], fraction: number): number {
  if (!sorted.length) return NaN
  const position = (sorted.length - 1) * fraction
  const lo = Math.floor(position)
  const hi = Math.ceil(position)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (position - lo)
}

export function activityStats(solves: Solve[]) {
  const counts = new Map<number, number>()
  for (const solve of solves) {
    const day = dayNumber(solve.createdAt)
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  const days = [...counts.keys()].sort((a, b) => a - b)
  let streak = 0
  let bestStreak = 0
  let previous = -Infinity
  for (const day of days) {
    streak = day === previous + 1 ? streak + 1 : 1
    bestStreak = Math.max(bestStreak, streak)
    previous = day
  }
  if (!days.length) return { daily: [], activeDays: 0, bestStreak: 0, capped: false }
  const last = days[days.length - 1]
  const first = Math.max(days[0], last - DAY_LIMIT + 1)
  const daily = Array.from({ length: last - first + 1 }, (_, index) => {
    const day = first + index
    return { day: new Date(day * 86400000).toISOString().slice(0, 10), count: counts.get(day) ?? 0 }
  })
  return { daily, activeDays: days.length, bestStreak, capped: first > days[0] }
}

export function analyzeSolves(solves: Solve[]) {
  const times = solves.map(effectiveTime)
  const valid = times.filter(Number.isFinite).sort((a, b) => a - b)
  let count = 0
  let mean = 0
  let m2 = 0
  for (const time of valid) {
    count++
    const delta = time - mean
    mean += delta / count
    m2 += delta * (time - mean)
  }
  const sampleSD = count > 1 ? Math.sqrt(m2 / (count - 1)) : NaN
  const bySession = new Map<string, number[]>()
  solves.forEach((solve, index) => {
    const indices = bySession.get(solve.sessionId) ?? []
    if (!bySession.has(solve.sessionId)) bySession.set(solve.sessionId, indices)
    indices.push(index)
  })
  const sessionIndices = Array.from(bySession.values())
  const positions = new Map<number, { indices: number[]; offset: number }>()
  for (const indices of sessionIndices) indices.forEach((index, offset) => positions.set(index, { indices, offset }))
  const windowIndices = (index: number, n: number) => {
    const position = positions.get(index)
    return position && position.offset + 1 >= n ? position.indices.slice(position.offset + 1 - n, position.offset + 1) : []
  }
  const averages = AVERAGE_SIZES.map((n) => {
    const rolling = new Array<number>(times.length).fill(NaN)
    let windows = 0
    for (const indices of sessionIndices) {
      if (indices.length < n) continue
      windows += indices.length - n + 1
      const values = rollingAverages(indices.map((index) => times[index]), n)
      indices.forEach((index, offset) => { rolling[index] = values[offset] })
    }
    let best = NaN
    let worst = NaN
    let bestIndex = -1
    let worstIndex = -1
    for (let index = n - 1; index < rolling.length; index++) {
      const value = rolling[index]
      if (Number.isNaN(value)) continue
      if (Number.isNaN(best) || value < best) { best = value; bestIndex = index }
      if (Number.isNaN(worst) || value > worst) { worst = value; worstIndex = index }
    }
    return { n, rolling, current: rolling.at(-1) ?? NaN, best, worst, bestIndex, worstIndex, windows, trim: trimCount(n) }
  })
  const rollingBySize = new Map(averages.map((average) => [average.n, average.rolling]))
  const chartStart = Math.max(0, times.length - CHART_LIMIT)
  const trend = times.slice(chartStart).map((time, index) => {
    const i = chartStart + index
    const numeric = (value: number) => Number.isFinite(value) ? value / 1000 : null
    return { index: i + 1, single: numeric(time), ao5: numeric(rollingBySize.get(5)![i]), ao12: numeric(rollingBySize.get(12)![i]), ao100: numeric(rollingBySize.get(100)![i]) }
  })
  const histogram: { label: string; count: number; from: number; to: number }[] = []
  if (valid.length) {
    const min = valid[0]
    const max = valid[valid.length - 1]
    const bins = min === max ? 1 : Math.min(24, Math.max(5, Math.ceil(Math.sqrt(valid.length))))
    const width = min === max ? Math.max(1, min * 0.01) : (max - min) / bins
    for (let index = 0; index < bins; index++) {
      const from = min + index * width
      const to = index === bins - 1 ? max : min + (index + 1) * width
      histogram.push({ from, to, label: `${(from / 1000).toFixed(2)}–${(to / 1000).toFixed(2)}s`, count: 0 })
    }
    for (const value of valid) histogram[Math.min(bins - 1, Math.floor((value - min) / width))].count++
  }
  const records = [
    ...pbHistory(times).map((index) => ({ type: 'Single', index, value: times[index] })),
    ...pbHistory(rollingBySize.get(5)!).map((index) => ({ type: 'ao5', index, value: rollingBySize.get(5)![index] })),
  ].sort((a, b) => b.index - a.index || a.type.localeCompare(b.type))
  return {
    times, validCount: count, attempts: times.length,
    best: valid[0] ?? NaN, worst: valid.at(-1) ?? NaN, mean: count ? mean : NaN,
    median: percentile(valid, 0.5), p25: percentile(valid, 0.25), p75: percentile(valid, 0.75), p90: percentile(valid, 0.9),
    sampleSD, cv: count > 1 && mean > 0 ? sampleSD / mean * 100 : NaN,
    dnf: solves.filter((solve) => solve.penalty === 'DNF').length,
    plus2: solves.filter((solve) => solve.penalty === '+2').length,
    averages, trend, histogram, records, windowIndices,
    largestSessionCount: sessionIndices.reduce((max, indices) => Math.max(max, indices.length), 0),
    activity: activityStats(solves),
  }
}
