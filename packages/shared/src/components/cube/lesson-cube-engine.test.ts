import { beforeAll, describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { KPattern, type KPuzzle } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import {
  applyLessonMove,
  createLessonCube,
  isLessonCubeSolved,
  resetLessonCube,
  undoLessonMove,
} from './lesson-cube-engine'

let kpuzzle: KPuzzle
beforeAll(async () => { kpuzzle = await cube3x3x3.kpuzzle() })

describe('lesson cube engine with real KPattern', () => {
  it('matches an independent fixed R U fixture, not the solved pattern', () => {
    const fixture = new KPattern(kpuzzle, {
      EDGES: { pieces: [8, 2, 3, 0, 4, 10, 6, 7, 5, 9, 1, 11], orientation: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      CORNERS: { pieces: [0, 2, 3, 4, 7, 5, 6, 1], orientation: [1, 0, 0, 2, 1, 0, 0, 2] },
      CENTERS: { pieces: [0, 1, 2, 3, 4, 5], orientation: [0, 0, 0, 0, 0, 0], orientationMod: [1, 1, 1, 1, 1, 1] },
    })
    const state = createLessonCube(kpuzzle)
    expect(state.pattern.isIdentical(fixture)).toBe(true)
    expect(state.pattern.isIdentical(kpuzzle.defaultPattern())).toBe(false)
    expect(state.solved).toBe(false)
    expect(state.moves).toEqual([])
  })

  it.each(['R', 'L', 'U', 'D', 'F', 'B'])('four %s turns preserve the initial pattern', (move) => {
    const initial = createLessonCube(kpuzzle)
    let state = initial
    for (let i = 0; i < 4; i++) state = applyLessonMove(state, move)
    expect(state.pattern.isIdentical(initial.pattern)).toBe(true)
    expect(state.moves).toHaveLength(4)
    expect(state.solved).toBe(false)
  })

  it.each(['R', 'Rw', 'Uw', 'Fw', 'M', 'E', 'S', 'x', 'y', 'z'])('%s and its inverse roundtrip exactly', (move) => {
    const initial = createLessonCube(kpuzzle)
    const inverse = new Alg(move).invert().toString()
    const state = applyLessonMove(applyLessonMove(initial, move), inverse)
    expect(state.pattern.isIdentical(initial.pattern)).toBe(true)
    expect(state.solved).toBe(false)
  })

  it.each([["U'", "R'"], ['U', 'U', 'U', 'R', 'R', 'R'], ['U2', 'U', 'R2', 'R']])('accepts valid solution %j by pattern, not string comparison', (...moves) => {
    let state = createLessonCube(kpuzzle)
    for (const move of moves) state = applyLessonMove(state, move)
    expect(state.solved).toBe(true)
    expect(isLessonCubeSolved(state.pattern)).toBe(true)
  })

  it('ignores whole puzzle orientation and center orientation only', () => {
    expect(isLessonCubeSolved(kpuzzle.defaultPattern().applyAlg('x y z'))).toBe(true)
    expect(isLessonCubeSolved(kpuzzle.defaultPattern().applyAlg('R'))).toBe(false)
    const solved = kpuzzle.defaultPattern()
    const centers = new KPattern(kpuzzle, {
      ...solved.patternData,
      CENTERS: { pieces: [0, 1, 2, 3, 4, 5], orientation: [1, 2, 3, 1, 2, 3] },
    })
    expect(isLessonCubeSolved(centers)).toBe(true)
  })

  it.each(['', '   ', '?', 'R U', 'R?', 'not-a-move', 'Q'])('rejects invalid input %j without mutating state', (input) => {
    const state = createLessonCube(kpuzzle)
    const before = JSON.stringify(state.pattern.patternData)
    expect(() => applyLessonMove(state, input)).toThrow()
    expect(JSON.stringify(state.pattern.patternData)).toBe(before)
    expect(state.moves).toEqual([])
    expect(state.solved).toBe(false)
  })

  it('undoes one move, restores the setup on reset and keeps prior states immutable', () => {
    const initial = createLessonCube(kpuzzle)
    expect(undoLessonMove(initial)).toBe(initial)
    const first = applyLessonMove(initial, "U'")
    const solved = applyLessonMove(first, "R'")
    const undone = undoLessonMove(solved)
    expect(undone.pattern.isIdentical(first.pattern)).toBe(true)
    expect(undone.moves).toEqual(["U'"])
    expect(undone.solved).toBe(false)
    const reset = resetLessonCube(solved)
    expect(reset.pattern.isIdentical(initial.pattern)).toBe(true)
    expect(reset.moves).toEqual([])
    expect(reset.solved).toBe(false)
    expect(solved.moves).toEqual(["U'", "R'"])
    expect(solved.solved).toBe(true)
  })
})
