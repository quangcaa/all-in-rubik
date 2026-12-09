import { Alg } from 'cubing/alg'
import { describe, expect, it } from 'vitest'
import { analyzeCfop } from './cfop-analysis'

const pll = "R U R' U' R' F R2 U' R' U' R U R' F'"
const oll = "R U R' U R U2 R'"
const f2l = "U R U R'"
const recorded = (moves: string, scramble = new Alg(moves).invert().toString()) => {
  const moveTimes = moves.split(' ').map((_, i) => i * 100)
  return { moves, scramble, moveTimes, time: moveTimes.at(-1)! }
}

const log = recorded(`U U' R' ${f2l} ${oll} ${pll}`)

async function ready(input = log) {
  const result = await analyzeCfop(input)
  if (result.status !== 'ready') throw new Error(`Expected ready, got ${result.status}`)
  return result
}

describe('CFOP analysis', () => {
  it('finds the four state boundaries and uses their time differences, not cumulative times', async () => {
    const result = await ready(log)
    expect(result.suggestedFace).toBe('D')
    expect(result.faces.D).toEqual([
      { move: 3, skipped: false, durationMs: 200 },
      { move: 7, skipped: false, durationMs: 400 },
      { move: 14, skipped: false, durationMs: 700 },
      { move: 28, skipped: false, durationMs: 1400 },
    ])
    expect(result.timing).toMatchObject({ status: 'recorded', totalMs: 2700 })
  })

  it('can select a non-D cross and ignores whole-cube rotation when evaluating milestones', async () => {
    // Rotate the previous fixture's face labels about x: U -> B, F -> U, D -> F; R is unchanged.
    const moves = log.moves.replace(/[UF]/g, (face) => face === 'U' ? 'B' : 'U')
    const result = await ready(recorded(`y y' ${moves}`))
    expect(result.suggestedFace).toBe('F')
    expect(result.faces.F.map((phase) => phase.move)).toEqual([5, 9, 16, 30])
  })

  it('distinguishes phases already complete at scramble from phases sharing a move', async () => {
    const result = await ready(recorded("U'", 'U'))
    expect(result.faces.D).toEqual([
      { move: 0, skipped: true, durationMs: 0 },
      { move: 0, skipped: true, durationMs: 0 },
      { move: 0, skipped: true, durationMs: 0 },
      { move: 1, skipped: false, durationMs: 0 },
    ])
    expect(result.faces.F.map(({ move, skipped }) => [move, skipped])).toEqual([[1, false], [1, true], [1, true], [1, true]])
  })

  it('does not pick a face when there are no discriminating checkpoints', async () => {
    const result = await ready(recorded("M'", 'M'))
    expect(result.suggestedFace).toBeNull()
  })

  it('accepts an orientation-independent finish and does not split tied timestamps into invented intervals', async () => {
    const result = await ready({ scramble: 'R x', moves: "R R2", moveTimes: [0, 0], time: 0 })
    expect(result.timing).toMatchObject({ status: 'recorded', totalMs: 0 })
    expect(result.faces.F.at(-1)?.durationMs).toBe(0)
  })

  it.each([
    [undefined, 2700, 'missing'],
    [[0, 100], 2700, 'incomplete'],
    [log.moveTimes.map((t) => t + 10), 2710, 'invalid'],
    [log.moveTimes.map((t, i) => i === 5 ? NaN : t), 2700, 'invalid'],
    [log.moveTimes.map((t, i) => i === 5 ? 100 : t), 2700, 'invalid'],
    [log.moveTimes, 4700, 'nonmatching'],
  ] as const)('keeps move checkpoints but no timing with %j / %s (%s)', async (moveTimes, time, status) => {
    const result = await analyzeCfop({ ...log, moveTimes: moveTimes ? [...moveTimes] : undefined, time })
    expect(result).toMatchObject({ status: 'ready', timing: { status }, faces: { D: [
      { move: 3, durationMs: null }, { move: 7, durationMs: null },
      { move: 14, durationMs: null }, { move: 28, durationMs: null },
    ] } })
  })

  it('does not infer phases from an incomplete move log or a different scramble', async () => {
    expect(await analyzeCfop({ ...log, moves: log.moves.split(' ').slice(0, -1).join(' ') })).toEqual({ status: 'not-solved' })
    expect(await analyzeCfop({ ...log, scramble: 'B2' })).toEqual({ status: 'not-solved' })
  })

  it('distinguishes missing and invalid inputs, and rejects logs continuing after an initial solve', async () => {
    expect(await analyzeCfop({ ...log, scramble: '' })).toEqual({ status: 'missing-scramble' })
    expect(await analyzeCfop({ ...log, moves: ' ' })).toEqual({ status: 'missing-moves' })
    expect(await analyzeCfop({ ...log, scramble: 'Q' })).toEqual({ status: 'invalid-scramble' })
    expect(await analyzeCfop({ ...log, moves: 'Q R' })).toEqual({ status: 'invalid-moves' })
    expect(await analyzeCfop(recorded("R' U U'", 'R'))).toEqual({ status: 'unexpected-solved' })
  })
})
