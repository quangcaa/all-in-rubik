import { describe, expect, it } from 'vitest'
import type { Solve } from '../../lib/types'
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
