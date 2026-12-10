import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { casesOfSet, type AlgCase, type AlgSetId } from '@rubik/shared/data/algs'
import { formulaMoves, normalizeFormula } from '@rubik/shared/formula/formulaPattern'
import { isLegacySet } from '../learn/learnNavigation'

export type PracticeCase = { entry: AlgCase; setup: string; solution: string }
export const aufMoves = ['', 'U', 'U2', "U'"] as const

const displayMoves = (alg: string) => formulaMoves(alg).map((move) => move.replace(/2'$/, '2')).join(' ')

function isPracticePattern(pattern: KPattern, set: AlgSetId) {
  const { CORNERS, EDGES } = pattern.patternData
  // cubing.js indexes U pieces first; DFR and FR are corner 4 and edge 8.
  const slotOpen = set === 'f2l'
  const fixed = (orbit: typeof CORNERS, slot: number) => orbit.pieces.every((piece, i) => (
    i < 4 || (slotOpen && i === slot) || (piece === i && orbit.orientation[i] === 0)
  ))
  if (!fixed(CORNERS, 4) || !fixed(EDGES, 8)) return false
  if (slotOpen) return CORNERS.pieces[4] !== 4 || CORNERS.orientation[4] !== 0 || EDGES.pieces[8] !== 8 || EDGES.orientation[8] !== 0
  const oriented = [...CORNERS.orientation, ...EDGES.orientation].every((value) => value === 0)
  if (set === 'oll') return !oriented
  return oriented && !aufMoves.some((auf) => pattern.applyAlg(auf).experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }))
}

export function preparePracticeCase(solved: KPattern, entry: AlgCase): PracticeCase | undefined {
  for (const solution of entry.algs) {
    try {
      const canonical = normalizeFormula(solved, { alg: solution }).recognition
      const pattern = solved.applyAlg(canonical)
      if (!isPracticePattern(pattern, entry.set)) continue
      let setup = canonical.toString()
      if (entry.setup) {
        try {
          if (solved.applyAlg(entry.setup).isIdentical(pattern)) setup = entry.setup
        } catch {
          // Malformed or mismatched catalog setups must not change the trained state.
        }
      }
      return { entry, setup: displayMoves(setup), solution: displayMoves(solution) }
    } catch {
      // Try another shipped algorithm if the first cannot produce a valid case.
    }
  }
}

export async function loadPracticeCases(set: AlgSetId): Promise<PracticeCase[]> {
  const entries = casesOfSet(set)
  if (!entries.length) return []
  if (!isLegacySet(entries[0].puzzle, set)) {
    // Generated entries have a setup only if it was verified with the shipped algorithms.
    // Keep the puzzle's original notation, including Square-1 tuple turns.
    return entries.flatMap((entry) => entry.setup?.trim() && entry.algs[0]
      ? [{ entry, setup: entry.setup, solution: entry.algs[0] }]
      : [])
  }
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  return entries.flatMap((entry) => {
    const result = preparePracticeCase(solved, entry)
    return result ? [result] : []
  })
}

export function practiceRound(item: PracticeCase, aufIndex: number) {
  if (!isLegacySet(item.entry.puzzle, item.entry.set)) return { setup: item.setup, solution: item.solution }
  const auf = new Alg(aufMoves[aufIndex])
  return {
    setup: new Alg(item.setup).concat(auf).toString(),
    solution: displayMoves(auf.invert().concat(new Alg(item.solution)).toString()),
  }
}
