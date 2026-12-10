import { Alg, Move } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import type { Solve } from '@rubik/shared/lib/types'

// cubing.js 3x3 center orbit order; face labels refer to the solved notation frame.
export const CROSS_FACES = ['U', 'L', 'F', 'R', 'B', 'D'] as const
export type CrossFace = typeof CROSS_FACES[number]
export const CFOP_PHASES = ['Cross', 'F2L', 'OLL', 'PLL'] as const

type SolveLog = Pick<Solve, 'scramble' | 'moves' | 'moveTimes' | 'time'>
type Timing = { status: 'recorded'; times: number[]; totalMs: number }
  | { status: 'missing' | 'incomplete' | 'invalid' | 'nonmatching' }

type Boundary = { move: number; skipped: boolean; durationMs: number | null }
export type CfopAnalysis = { status: 'ready'; timing: Timing; suggestedFace: CrossFace | null; faces: Record<CrossFace, Boundary[]> }
  | { status: 'missing-scramble' | 'missing-moves' | 'invalid-scramble' | 'invalid-moves' | 'not-solved' | 'unexpected-solved' | 'unavailable' }

function readTiming(log: SolveLog, moveCount: number): Timing {
  const times = log.moveTimes
  if (!times?.length) return { status: 'missing' }
  if (times.length !== moveCount) return { status: 'incomplete' }
  // SmartTimerState writes an integer ms offset from the first observed move, not inspection/start wall time.
  if (times[0] !== 0) return { status: 'invalid' }
  for (let i = 0; i < times.length; i++) {
    if (!Number.isSafeInteger(times[i]) || times[i] < 0 || (i > 0 && times[i] < times[i - 1])) return { status: 'invalid' }
  }
  const totalMs = times[times.length - 1]
  if (totalMs !== log.time) return { status: 'nonmatching' }
  return { status: 'recorded', times, totalMs }
}

function phaseReached(pattern: KPattern, reference: KPattern): number {
  const { EDGES, CORNERS } = pattern.patternData
  const target = reference.patternData
  const matches = (orbit: 'EDGES' | 'CORNERS', i: number) =>
    pattern.patternData[orbit].pieces[i] === target[orbit].pieces[i] &&
    pattern.patternData[orbit].orientation[i] === target[orbit].orientation[i]
  // Reid order: UF UR UB UL / DF DR DB DL FR FL BR BL; U corners then D corners.
  for (let i = 4; i < 8; i++) if (!matches('EDGES', i)) return 0
  for (let i = 8; i < 12; i++) if (!matches('EDGES', i)) return 1
  for (let i = 4; i < 8; i++) if (!matches('CORNERS', i)) return 1
  for (let i = 0; i < 4; i++) {
    // In a rotated reference, compare each last-layer piece's orientation to its own solved orientation.
    if (EDGES.orientation[i] !== target.EDGES.orientation[target.EDGES.pieces.indexOf(EDGES.pieces[i])] ||
        CORNERS.orientation[i] !== target.CORNERS.orientation[target.CORNERS.pieces.indexOf(CORNERS.pieces[i])]) return 2
  }
  return 3
}

const centerKey = (pattern: KPattern) => pattern.patternData.CENTERS.pieces.join(',')
const solved = (pattern: KPattern) => pattern.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })

export async function analyzeCfop(log: SolveLog): Promise<CfopAnalysis> {
  if (!log.scramble.trim()) return { status: 'missing-scramble' }
  const tokens = log.moves?.trim().split(/\s+/).filter(Boolean) ?? []
  if (!tokens.length) return { status: 'missing-moves' }
  const { cube3x3x3 } = await import('cubing/puzzles')
  const puzzle = await cube3x3x3.kpuzzle()
  const initial = puzzle.defaultPattern()
  let pattern: KPattern
  try {
    const scramble = new Alg(log.scramble)
    pattern = initial.applyAlg(scramble)
  } catch {
    return { status: 'invalid-scramble' }
  }
  if (solved(pattern)) return { status: 'unexpected-solved' }

  // Bring centers back to canonical orientation at each step, then put each candidate cross color on D.
  const toDown = ["x2", "z'", "x'", 'z', 'x', ''].map((alg) => puzzle.algToTransformation(alg))
  const references = toDown.map((rotation) => initial.applyTransformation(rotation))
  const restore = new Map(toDown.flatMap((rotation) => ['', 'y', 'y2', "y'"].map((alg) => {
    const grip = rotation.applyAlg(alg)
    return [centerKey(initial.applyTransformation(grip)), grip.invert()] as const
  })))
  const phaseMoves: number[][] = CROSS_FACES.map(() => [])
  let endedEarly = false
  for (let i = 0; i <= tokens.length; i++) {
    if (i > 0) {
      try {
        pattern = pattern.applyMove(new Move(tokens[i - 1]))
      } catch {
        return { status: 'invalid-moves' }
      }
    }
    if (solved(pattern)) {
      if (i < tokens.length) endedEarly = true
    } else if (i === tokens.length) {
      return { status: 'not-solved' }
    }
    const orientation = restore.get(centerKey(pattern))
    if (!orientation) return { status: 'unavailable' }
    const normalized = pattern.applyTransformation(orientation)
    toDown.forEach((rotation, face) => {
      const reached = phaseReached(normalized.applyTransformation(rotation), references[face])
      const boundaries = phaseMoves[face]
      for (let phase = boundaries.length; phase < reached; phase++) boundaries.push(i)
    })
  }
  if (endedEarly) return { status: 'unexpected-solved' }

  const timing = readTiming(log, tokens.length)
  const faces = {} as Record<CrossFace, Boundary[]>
  const scores = phaseMoves.map((boundaries, i) => {
    const earlier = boundaries.filter((move) => move < tokens.length)
    faces[CROSS_FACES[i]] = [...boundaries, tokens.length].map((move, phase, all) => {
      const previous = all[phase - 1] ?? 0
      const skipped = move === previous
      const at = (index: number) => timing.status === 'recorded' && index > 0 ? timing.times[index - 1] : 0
      return { move, skipped, durationMs: timing.status === 'recorded' ? at(move) - at(previous) : null }
    })
    // Favor separately observable checkpoints, then the most progress before the final move; never break a tie by color.
    return new Set(earlier).size * CFOP_PHASES.length + earlier.length
  })
  const best = Math.max(...scores)
  const suggestedFace = best > 0 && scores.filter((score) => score === best).length === 1 ? CROSS_FACES[scores.indexOf(best)] : null
  return { status: 'ready', timing, faces, suggestedFace }
}
