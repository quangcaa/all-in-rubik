import { describe, expect, it } from 'vitest'
import type { TrainerResult } from '@rubik/shared/lib/types'
import { statsByCase } from './trainerLogic'

const result = (time: number, mode: TrainerResult['mode'] = 'timed'): TrainerResult => ({ id: String(time), caseId: 'case', time, mode, createdAt: 1, correct: true })

describe('trainer result integrity', () => {
  it('ignores legacy progress placeholders and invalid timed records without modifying them', () => {
    const records = [result(0), result(-1), result(Infinity), result(NaN), result(1200), result(1800)]
    expect(statsByCase(records).get('case')).toEqual({ attempts: 2, timed: 2, recognition: 0, correct: 0, best: 1200, mean: 1500 })
    expect(records).toHaveLength(6)
    expect(statsByCase([result(0)]).size).toBe(0)
  })
  it('keeps legacy recognition accuracy without including it in timed latency', () => {
    expect(statsByCase([result(0, 'recognition'), result(420, 'recognition')]).get('case')).toEqual({ attempts: 2, timed: 0, recognition: 2, correct: 2, best: Infinity, mean: 0 })
  })
})
