import { describe, expect, it } from 'vitest'
import { mean, rollingAverages, sessionSummary, trimCount, trimmedAverage } from './averages'
import { blockResult } from '../timer/moduleStats'
import { effectiveTime, formatAverage, formatTime, parseTimeInput } from '@rubik/shared/lib/format'

const D = Infinity

describe('trimCount', () => {
  it('theo chuẩn 5% làm tròn lên', () => {
    expect(trimCount(5)).toBe(1)
    expect(trimCount(12)).toBe(1)
    expect(trimCount(50)).toBe(3)
    expect(trimCount(100)).toBe(5)
    expect(trimCount(1000)).toBe(50)
    expect(trimCount(3)).toBe(0)
  })
})

describe('trimmedAverage', () => {
  it('ao5 bỏ tốt nhất và tệ nhất', () => {
    expect(trimmedAverage([10000, 12000, 11000, 9000, 20000])).toBe(11000)
  })
  it('một DNF trong ao5 bị bỏ đi', () => {
    expect(trimmedAverage([10000, 12000, 11000, 9000, D])).toBe(11000)
  })
  it('hai DNF trong ao5 thì DNF', () => {
    expect(trimmedAverage([10000, D, 11000, 9000, D])).toBe(D)
  })
  it('ao12 với một DNF', () => {
    const times = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, D].map((x) => x * 1000)
    // bỏ 1000 và DNF → trung bình 2..11
    expect(trimmedAverage(times)).toBe(6500)
  })
})

describe('mean', () => {
  it('mo3 thường', () => expect(mean([1000, 2000, 3000])).toBe(2000))
  it('mo3 có DNF', () => expect(mean([1000, D, 3000])).toBe(D))
})

describe('rollingAverages', () => {
  it('khớp với tính trực tiếp từng cửa sổ', () => {
    const times = Array.from({ length: 60 }, (_, i) => (i % 7 === 3 ? D : 8000 + ((i * 937) % 5000)))
    for (const n of [3, 5, 12, 50]) {
      const roll = rollingAverages(times, n)
      for (let i = 0; i < times.length; i++) {
        if (i < n - 1) expect(roll[i]).toBeNaN()
        else {
          const w = times.slice(i - n + 1, i + 1)
          const expected = n === 3 ? mean(w) : trimmedAverage(w)
          if (expected === D) expect(roll[i]).toBe(D)
          else expect(roll[i]).toBeCloseTo(expected, 6)
        }
      }
    }
  })
})

describe('formatTime', () => {
  it('định dạng giây, phút, cắt bớt thay vì làm tròn', () => {
    expect(formatTime(12345)).toBe('12.34')
    expect(formatTime(12345, 3)).toBe('12.345')
    expect(formatTime(62340)).toBe('1:02.34')
    expect(formatTime(D)).toBe('DNF')
    expect(formatTime(NaN)).toBe('-')
  })
})

describe('statistics regression cases', () => {
  it('session mean excludes DNF, but mo3 still counts it', () => {
    const times = [10000, D, 14000]
    expect(sessionSummary(times)).toMatchObject({ count: 3, solved: 2, best: 10000, worst: 14000, mean: 12000 })
    expect(rollingAverages(times, 3).at(-1)).toBe(D)
    for (const empty of [[], [D, D]]) {
      const summary = sessionSummary(empty)
      expect(summary.count).toBe(empty.length)
      expect(summary.solved).toBe(0)
      expect(summary.best).toBeNaN()
      expect(summary.worst).toBeNaN()
      expect(summary.mean).toBeNaN()
    }
  })

  it.each([5, 12])('ao%i trims one DNF but not two', (n) => {
    const times = [1000, ...Array<number>(n - 2).fill(10000), D]
    expect(rollingAverages(times, n).at(-1)).toBe(10000)
    times[1] = D
    expect(rollingAverages(times, n).at(-1)).toBe(D)
  })

  it.each([3, 5, 12])('best rolling %i remains earlier when the current window slows down', (n) => {
    const times = [...Array<number>(n).fill(10000), ...Array<number>(n).fill(20000)]
    const solves = times.map((time, i) => ({ id: String(i), sessionId: 's', time, penalty: 'none' as const, createdAt: i, scramble: '' }))
    const block = { statType: 'average', averageCount: n, session: true, color: 'text' } as const
    expect(blockResult(solves, { ...block, sortBy: 'best' })).toEqual({ value: 10000, solves: solves.slice(0, n) })
    expect(blockResult(solves, { ...block, sortBy: 'current' })).toEqual({ value: 20000, solves: solves.slice(n) })
  })

  it('applies +2 before sorting and trimming the average', () => {
    const times = [
      effectiveTime({ time: 9000, penalty: '+2' }),
      effectiveTime({ time: 10000, penalty: 'none' }),
      effectiveTime({ time: 12000, penalty: 'none' }),
      effectiveTime({ time: 13000, penalty: 'none' }),
      effectiveTime({ time: 14000, penalty: 'DNF' }),
    ]
    expect(times).toEqual([11000, 10000, 12000, 13000, D])
    expect(rollingAverages(times, 5).at(-1)).toBe(12000)
    expect(sessionSummary(times).mean).toBe(11500)
  })

  it.each([[50, 3], [100, 5]])('ao%i permits exactly %i DNFs', (n, k) => {
    const times = Array.from({ length: n }, (_, i) => i < k ? D : 10000)
    expect(rollingAverages(times, n).at(-1)).toBe(10000)
    times[k] = D
    expect(rollingAverages(times, n).at(-1)).toBe(D)
  })

  it('a DNF rolling window recovers when the DNF leaves', () => {
    expect(rollingAverages([D, D, 10000, 10000, 10000, 10000], 5).slice(4)).toEqual([D, 10000])
    expect(rollingAverages([D, 12000, 10000, D], 1)).toEqual([D, 12000, 10000, D])
    expect(rollingAverages([10000, 12000], 5)).toEqual([NaN, NaN])
  })

  it('rounds averages, keeps singles truncated, and carries into minutes', () => {
    expect(formatTime(11916.666)).toBe('11.91')
    expect(formatAverage(11916.666)).toBe('11.92')
    expect(formatAverage(12345)).toBe('12.35')
    expect(formatAverage(59996)).toBe('1:00.00')
    expect(formatAverage(11916.666, 3)).toBe('11.917')
    expect(formatAverage(D)).toBe('DNF')
    expect(formatAverage(NaN)).toBe('-')
    expect(formatAverage(null)).toBe('-')
  })
})

describe('parseTimeInput', () => {
  it('nhiều định dạng', () => {
    expect(parseTimeInput('12.34')).toEqual({ time: 12340, penalty: 'none' })
    expect(parseTimeInput('1234')).toEqual({ time: 12340, penalty: 'none' })
    expect(parseTimeInput('10234')).toEqual({ time: 62340, penalty: 'none' })
    expect(parseTimeInput('1:02.34')).toEqual({ time: 62340, penalty: 'none' })
    expect(parseTimeInput('dnf')).toEqual({ time: 0, penalty: 'DNF' })
    expect(parseTimeInput('14.00+')).toEqual({ time: 12000, penalty: '+2' })
    expect(parseTimeInput('abc')).toBeNull()
  })
})
