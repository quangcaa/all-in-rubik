import type { Solve } from '../../lib/types'
import { effectiveTime } from '../../lib/format'
import type { StatsBlock } from '../../store/timerModules'
import { rollingAverages, sessionSummary, trimmedAverage, mean } from '../stats/averages'

export function chronological(solves: Solve[]) {
  return [...solves].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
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
export function distributionData(solves: Solve[]) {
  const times = solves.map(effectiveTime).filter(Number.isFinite)
  if (!times.length) return []
  const min = times.reduce((value, time) => Math.min(value, time), Infinity)
  const max = times.reduce((value, time) => Math.max(value, time), -Infinity)
  const count = Math.min(10, Math.max(1, Math.ceil(Math.sqrt(times.length))))
  const width = max === min ? 1 : (max - min) / count
  const bins = Array.from({ length: max === min ? 1 : count }, (_, i) => ({ from: min + i * width, to: max === min || i === count - 1 ? max : min + (i + 1) * width, count: 0 }))
  times.forEach((time) => bins[Math.min(bins.length - 1, Math.floor((time - min) / width))].count++)
  return bins
}
export function consistencyData(solves: Solve[], now = new Date()) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13 + i)
    return { date, key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`, count: 0 }
  })
  solves.forEach((solve) => {
    const date = new Date(solve.createdAt)
    const day = days.find((day) => day.key === `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`)
    if (day) day.count++
  })
  return days.map(({ date, count }) => ({ day: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), count }))
}
