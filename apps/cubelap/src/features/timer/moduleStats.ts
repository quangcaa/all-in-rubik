import type { Solve } from '@rubik/shared/lib/types'
import { effectiveTime, formatTime } from '@rubik/shared/lib/format'
import type { StatsBlock } from '../../store/timerModules'
import { rollingAverages, sessionSummary, trimmedAverage, mean } from '../stats/averages'

const byCreated = (a: Solve, b: Solve) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
export function chronological(solves: Solve[]) {
  for (let i = 1; i < solves.length; i++) {
    if (byCreated(solves[i - 1], solves[i]) > 0) return [...solves].sort(byCreated)
  }
  return solves
}
export function blockLabel(block: StatsBlock) {
  const metric = block.statType === 'single' ? 'single' : block.statType === 'mean' ? 'Mean' : block.averageCount === 0 ? 'Overall average' : block.averageCount === 3 ? 'mo3' : `ao${block.averageCount}`
  return `${block.sortBy} ${block.session ? 'session' : 'event'} ${metric}`
}
export function blockResult(solves: Solve[], block: StatsBlock): { value: number; solves: Solve[] } {
  const ordered = chronological(solves)
  const times = ordered.map(effectiveTime)
  if (block.statType === 'mean') return { value: sessionSummary(times).mean, solves: ordered }
  if (block.statType === 'single') {
    const finite = ordered.filter((solve) => Number.isFinite(effectiveTime(solve)))
    const chosen = finite.reduce<Solve | undefined>((best, solve) => !best || (block.sortBy === 'worst' ? effectiveTime(solve) > effectiveTime(best) : effectiveTime(solve) < effectiveTime(best)) ? solve : best, undefined)
    return { value: chosen ? effectiveTime(chosen) : NaN, solves: chosen ? [chosen] : [] }
  }
  const n = block.averageCount || ordered.length
  if (!n || times.length < n) return { value: NaN, solves: [] }
  if (!block.averageCount) return { value: n === 3 ? mean(times) : trimmedAverage(times), solves: ordered }
  const values = rollingAverages(times, n)
  let end = times.length - 1
  if (block.sortBy !== 'current') {
    end = -1
    values.forEach((value, i) => {
      if (!Number.isNaN(value) && (end < 0 || (block.sortBy === 'worst' ? value > values[end] : value < values[end]))) end = i
    })
  }
  return { value: end < 0 ? NaN : values[end], solves: end < 0 ? [] : ordered.slice(end - n + 1, end + 1) }
}
export function graphData(solves: Solve[]) {
  const times = chronological(solves).map(effectiveTime)
  const ao5 = rollingAverages(times, 5)
  const ao12 = rollingAverages(times, 12)
  const seconds = (value: number) => Number.isFinite(value) ? value / 1000 : null
  return times.map((time, i) => ({ solve: i + 1, time: seconds(time), ao5: seconds(ao5[i]), ao12: seconds(ao12[i]) }))
}
export function distributionRangeLabel(from: number, to: number) {
  const label = (time: number) => formatTime(time, 2).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  return `${label(from)}–${label(to)}`
}
export function distributionData(solves: Solve[]) {
  const times = solves.map(effectiveTime).filter(Number.isFinite)
  if (!times.length) return []
  const min = times.reduce((value, time) => Math.min(value, time), Infinity)
  const max = times.reduce((value, time) => Math.max(value, time), -Infinity)
  const from = Math.floor(min / 1000) * 1000
  const to = Math.max(from + 1000, Math.ceil(max / 1000) * 1000)
  const count = min === max ? 1 : 10
  const width = (to - from) / count
  const bins = Array.from({ length: count }, (_, i) => ({ from: from + i * width, to: from + (i + 1) * width, count: 0 }))
  times.forEach((time) => bins[Math.min(count - 1, Math.floor((time - from) / width))].count++)
  return bins
}
export function consistencyData(solves: Solve[], now = new Date()) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13 + i)
    return { date, key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`, count: 0 }
  })
  const byKey = new Map(days.map((day) => [day.key, day]))
  solves.forEach((solve) => {
    const date = new Date(solve.createdAt)
    const day = byKey.get(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`)
    if (day) day.count++
  })
  return days.map(({ date, count }) => ({ day: `${date.getMonth() + 1}/${date.getDate()}`, count }))
}
