import { describe, expect, it } from 'vitest'
import type { Solve } from '@rubik/shared/lib/types'
import type { StatsBlock } from '../../store/timerModules'
import { blockResult, consistencyData, distributionData, graphData } from './moduleStats'
const solve = (time: number, i: number, penalty: Solve['penalty'] = 'none'): Solve => ({ id: String(i), sessionId: 's', time, penalty, createdAt: i, scramble: '' })
const block: StatsBlock = { statType: 'average', sortBy: 'current', averageCount: 5, session: true, color: 'text' }
describe('timer module statistics', () => {
  it('uses chronological windows, raw ms and separate +2 penalties', () => {
    const solves = [solve(1000, 1), solve(2000, 2, '+2'), solve(3000, 3), solve(4000, 4), solve(9000, 5, 'DNF')]
    expect(blockResult(solves.toReversed(), block).value).toBeCloseTo(11000 / 3)
    expect(blockResult(solves.toReversed(), block).solves.map((s) => s.id)).toEqual(['1', '2', '3', '4', '5'])
    expect(solves[1].time).toBe(2000)
  })
  it('keeps insufficient results NaN and untrimmed DNF Infinity', () => {
    expect(blockResult([solve(1000, 1)], block).value).toBeNaN()
    expect(blockResult([solve(1000, 1), solve(2000, 2), solve(3000, 3, 'DNF')], { ...block, averageCount: 3 }).value).toBe(Infinity)
  })
  it('calculates best and worst rolling windows, and mean excluding DNF', () => {
    const solves = [1, 2, 3, 10].map((t, i) => solve(t * 1000, i))
    expect(blockResult(solves, { ...block, sortBy: 'best', averageCount: 3 }).value).toBe(2000)
    expect(blockResult(solves, { ...block, sortBy: 'worst', averageCount: 3 }).value).toBe(5000)
    expect(blockResult([...solves, solve(1, 5, 'DNF')], { ...block, statType: 'mean' }).value).toBe(4000)
    expect(blockResult(solves, { ...block, averageCount: 0 }).value).toBe(4000)
  })
  it('does not send NaN or Infinity to charts; DNF retains a gap', () => {
    const data = graphData([solve(1000, 1), solve(2000, 2, '+2'), solve(1000, 3, 'DNF')])
    expect(data.map((d) => d.time)).toEqual([1, 4, null])
    expect(data.every((d) => Object.values(d).every((v) => v === null || Number.isFinite(v)))).toBe(true)
    expect(distributionData([solve(1000, 1, 'DNF')])).toEqual([])
  })
  it('bins actual completed solves including +2, including equal times', () => {
    const data = distributionData([solve(1000, 1), solve(1000, 2), solve(1000, 3, '+2'), solve(1000, 4, 'DNF')])
    expect(data.reduce((sum, bin) => sum + bin.count, 0)).toBe(3)
    expect(distributionData([solve(1000, 1), solve(1000, 2)])).toHaveLength(1)
  })
  it('uses ten equal intervals between outward-rounded second boundaries', () => {
    const data = distributionData([solve(12340, 1), solve(17890, 2)])
    expect(data).toHaveLength(10)
    expect(data[0]).toEqual({ from: 12000, to: 12600, count: 1 })
    expect(data.at(-1)).toEqual({ from: 17400, to: 18000, count: 1 })
    expect(data.every((bin) => bin.to - bin.from === 600)).toBe(true)
    expect(data.reduce((sum, bin) => sum + bin.count, 0)).toBe(2)
  })
  it('counts internal boundaries once on the right and includes the final maximum', () => {
    const data = distributionData([10000, 10099, 10100, 10101, 10999, 11000].map((time, i) => solve(time, i)))
    expect(data.map((bin) => bin.count)).toEqual([2, 2, 0, 0, 0, 0, 0, 0, 0, 2])
    expect(data.at(-1)?.to).toBe(11000)
  })
  it.each([0, 1000, 12345, 60000])('gives singleton and repeated %i ms times a nonzero interval', (time) => {
    const from = Math.floor(time / 1000) * 1000
    expect(distributionData([solve(time, 1)])).toEqual([{ from, to: from + 1000, count: 1 }])
    expect(distributionData([solve(time, 1), solve(time, 2)])).toEqual([{ from, to: from + 1000, count: 2 }])
  })
  it('includes effective +2 times, excludes DNF and keeps empty intervals across a minute', () => {
    const solves = [solve(58000, 1), solve(58000, 2, '+2'), solve(62000, 3), solve(999999, 4, 'DNF')]
    const data = distributionData(solves)
    expect(data[0]).toEqual({ from: 58000, to: 58400, count: 1 })
    expect(data[5]).toEqual({ from: 60000, to: 60400, count: 1 })
    expect(data.at(-1)).toEqual({ from: 61600, to: 62000, count: 1 })
    expect(data.filter((bin) => bin.count === 0)).toHaveLength(7)
    expect(data.reduce((sum, bin) => sum + bin.count, 0)).toBe(3)
    expect(solves[1].time).toBe(58000)
    expect(distributionData([])).toEqual([])
  })
  it('counts actual solves on 14 local calendar days including DNF', () => {
    const now = new Date(2026, 2, 15, 12)
    const solves = [solve(1000, new Date(2026, 2, 15).getTime(), 'DNF'), solve(1000, new Date(2026, 2, 2).getTime()), solve(1000, new Date(2026, 2, 1).getTime())]
    const data = consistencyData(solves, now)
    expect(data).toHaveLength(14)
    expect(data[0].count).toBe(1)
    expect(data.at(-1)?.count).toBe(1)
    expect(data.reduce((sum, day) => sum + day.count, 0)).toBe(2)
  })
  it('keeps zero practice days and local midnight boundaries across a month change', () => {
    const now = new Date(2026, 3, 1, 12)
    const solves = [solve(1000, new Date(2026, 2, 18, 23, 59).getTime()), solve(1000, new Date(2026, 2, 19).getTime(), 'DNF'), solve(1000, new Date(2026, 3, 1, 23, 59).getTime()), solve(1000, new Date(2026, 3, 2).getTime())]
    const data = consistencyData(solves, now)
    expect(data).toHaveLength(14)
    expect(data[0].count).toBe(1)
    expect(data.at(-1)?.count).toBe(1)
    expect(data.filter((day) => day.count > 0)).toHaveLength(2)
    expect(data.filter((day) => day.count === 0)).toHaveLength(12)
  })
})
