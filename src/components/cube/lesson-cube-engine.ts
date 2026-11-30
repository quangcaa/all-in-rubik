import { Move } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'

export const LESSON_CUBE_SETUP = 'R U'

export interface LessonCubeState {
  readonly initialPattern: KPattern
  readonly pattern: KPattern
  readonly moves: readonly string[]
  readonly solved: boolean
}

export function isLessonCubeSolved(pattern: KPattern): boolean {
  // The installed cubing API delegates this to experimentalIs3x3x3Solved.
  return pattern.experimentalIsSolved({
    ignorePuzzleOrientation: true,
    ignoreCenterOrientation: true,
  })
}

export function createLessonCube(kpuzzle: KPuzzle): LessonCubeState {
  const initialPattern = kpuzzle.defaultPattern().applyAlg(LESSON_CUBE_SETUP)
  return { initialPattern, pattern: initialPattern, moves: [], solved: isLessonCubeSolved(initialPattern) }
}

export function applyLessonMove(state: LessonCubeState, input: string): LessonCubeState {
  if (!input.trim()) throw new Error('Nước xoay không được để trống.')
  const move = new Move(input)
  const pattern = state.pattern.applyMove(move)
  return {
    initialPattern: state.initialPattern,
    pattern,
    moves: [...state.moves, move.toString()],
    solved: isLessonCubeSolved(pattern),
  }
}

export function undoLessonMove(state: LessonCubeState): LessonCubeState {
  if (state.moves.length === 0) return state
  const moves = state.moves.slice(0, -1)
  const pattern = state.initialPattern.applyAlg(moves.join(' '))
  return { initialPattern: state.initialPattern, pattern, moves, solved: isLessonCubeSolved(pattern) }
}

export function resetLessonCube(state: LessonCubeState): LessonCubeState {
  return {
    initialPattern: state.initialPattern,
    pattern: state.initialPattern,
    moves: [],
    solved: isLessonCubeSolved(state.initialPattern),
  }
}
