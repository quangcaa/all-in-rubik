import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { OLL_CASES } from '@rubik/shared/data/algs/oll'
import { PLL_CASES } from '@rubik/shared/data/algs/pll'
import type { EventId } from '@rubik/shared/lib/events'
import { generateScramble } from './scramble'

export const STEP_SCRAMBLES = {
  Cross: 'Short scramble for practicing the D-face cross. The other pieces may also be scrambled.',
  F2L: 'The D-face cross and three slots are solved. Practice the front-right pair, then stop.',
  OLL: 'Both lower layers are solved. Orient the U layer; permutation can remain unsolved.',
  PLL: 'Both lower layers are solved and the U layer is already oriented. Permute the last layer and align U.',
} as const
export type ScrambleStep = keyof typeof STEP_SCRAMBLES

export const supportsStepScrambles = (event: EventId) => event === '333' || event === '333oh'
export const supportsBulkScrambles = (event: EventId) => event !== 'other'
export const MAX_BULK_SCRAMBLES = 50

export function validScrambleQuantity(quantity: number) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_BULK_SCRAMBLES
}

export async function generateBulkScrambles(event: EventId, quantity: number, signal: AbortSignal) {
  if (!supportsBulkScrambles(event) || !validScrambleQuantity(quantity)) throw new Error('Invalid scramble request.')
  const scrambles: string[] = []
  for (let i = 0; i < quantity; i++) {
    signal.throwIfAborted()
    const scramble = await generateScramble(event)
    signal.throwIfAborted()
    scrambles.push(scramble)
  }
  return scrambles.join('\n')
}

// cubing.js orders EDGES as UF UR UB UL DF DR DB DL FR FL BR BL,
// and CORNERS as UFR UBR UBL UFL DFR DFL DBL DBR.
function matchesStep(step: ScrambleStep, pattern: KPattern) {
  const { EDGES, CORNERS, CENTERS } = pattern.patternData
  const solved = (orbit: typeof EDGES, slots: number[]) => slots.every((i) => orbit.pieces[i] === i && orbit.orientation[i] === 0)
  if (!CENTERS.pieces.every((piece, i) => piece === i)) return false
  const cross = solved(EDGES, [4, 5, 6, 7])
  if (step === 'Cross') return !cross
  if (!cross) return false
  if (step === 'F2L') return solved(EDGES, [9, 10, 11]) && solved(CORNERS, [5, 6, 7]) && !(solved(EDGES, [8]) && solved(CORNERS, [4]))
  if (!solved(EDGES, [8, 9, 10, 11]) || !solved(CORNERS, [4, 5, 6, 7])) return false
  const oriented = [EDGES, CORNERS].every((orbit) => orbit.orientation.slice(0, 4).every((ori) => ori === 0))
  if (step === 'OLL') return !oriented
  return oriented && !uTurns.some((turn) => pattern.applyAlg(turn).experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }))
}

const f2lSetups = ["R U R'", "R U' R'", "R U2 R'", "F' U F", "F' U' F", "F' U2 F", "R U' R' U R U' R'", "R U R' U' F' U F"]
const uTurns = ['', 'U', 'U2', "U'"]
const randomItem = <T>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)]
const normalize = (alg: string) => new Alg(alg).expand().simplify({ cancel: true, puzzleLoader: cube3x3x3 }).toString()

export async function generateStepScramble(event: EventId, step: ScrambleStep, random = Math.random) {
  if (!supportsStepScrambles(event)) throw new Error('Step practice is only available for 3x3 and 3x3 One-Handed.')
  const cube = (await cube3x3x3.kpuzzle()).defaultPattern()
  if (step === 'Cross') {
    const faces = ['U', 'D', 'R', 'L', 'F', 'B']
    const turns: string[] = []
    let previous = ''
    const count = 3 + Math.floor(random() * 4)
    for (let i = 0; i < count; i++) {
      const face = randomItem(faces.filter((f) => f !== previous), random)
      turns.push(face + randomItem(['', '2', "'"], random))
      previous = face
    }
    const scramble = turns.join(' ')
    return matchesStep(step, cube.applyAlg(scramble)) ? scramble : `${scramble} ${previous === 'F' ? 'R' : 'F'}`
  }
  const solvers = step === 'OLL' ? OLL_CASES : PLL_CASES
  const candidates = step === 'F2L' ? f2lSetups : solvers.flatMap((item) => item.setup ? [item.setup] : [])
  const offset = Math.floor(random() * candidates.length)
  const auf = randomItem(uTurns, random)
  for (let i = 0; i < candidates.length; i++) {
    const scramble = normalize(`${candidates[(offset + i) % candidates.length]} ${auf}`.trim())
    if (matchesStep(step, cube.applyAlg(scramble))) return scramble
  }
  throw new Error('No matching practice setup.')
}
