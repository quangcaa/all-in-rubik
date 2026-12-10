import { Alg } from 'cubing/alg'
import { puzzles, type PuzzleLoader } from 'cubing/puzzles'
import type { KPattern } from 'cubing/kpuzzle'
import type { ExperimentalStickering } from 'cubing/twisty'
import { getPuzzle } from '../data/algs/puzzles'
import type { PuzzleId } from '../data/algs/types'

/** `played` holds the formula moves already executed on top of the starting state. */
export type FormulaState = { puzzle?: PuzzleId; setup?: string; alg?: string; stickering?: string; played?: string }

type MaskPromise = ReturnType<NonNullable<PuzzleLoader['stickeringMask']>>
const masks = new Map<string, MaskPromise>()
const fullMask: Awaited<MaskPromise> = { orbits: {} }
const solvedGrips = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((tilt) =>
  ['', 'y', 'y2', "y'"].map((turn) => `${tilt} ${turn}`.trim()),
)
const centerKey = (pattern: KPattern) => pattern.patternData.CENTERS.pieces.join()
const yellowUp = new Alg('x2')

export function getFormulaPuzzle(puzzle: PuzzleId = '3x3') {
  const info = getPuzzle(puzzle)!
  return { info, loader: puzzles[info.cubingId] }
}

export function hasFormulaState({ setup, alg, played }: FormulaState) {
  // An explicit setup can describe a solved state; an absent/blank formula cannot.
  return alg === undefined ? setup === '' || Boolean(setup?.trim() || played?.trim()) : Boolean(alg.trim())
}

export function getFormulaMask(stickering = 'full', puzzle: PuzzleId = '3x3') {
  const { info, loader } = getFormulaPuzzle(puzzle)
  if (!info.stickeringMask || !loader.stickeringMask) return Promise.resolve(fullMask)
  const key = `${info.cubingId}:${stickering}`
  let mask = masks.get(key)
  if (!mask) {
    mask = loader.stickeringMask(stickering as ExperimentalStickering)
    masks.set(key, mask)
  }
  return mask
}

export function stickerAt(pattern: KPattern, orbit: string, piece: number, face: number) {
  const { pieces, orientation } = pattern.patternData[orbit]
  const { numOrientations } = pattern.kpuzzle.lookupOrbitDefinition(orbit)
  return [pieces[piece], (numOrientations - orientation[piece] + face) % numOrientations] as const
}

/** Expand repeated groups into public notation steps, keeping Square-1 layer pairs together. */
export function formulaMoves(alg: string) {
  const moves = [...new Alg(alg).expand().experimentalLeafMoves()]
  const steps: string[] = []
  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i]
    if (move.family === 'U_SQ_' || move.family === 'D_SQ_') {
      const next = moves[i + 1]
      const topFirst = move.family === 'U_SQ_'
      // Inverted groups expand the two independent layer turns in reverse order.
      const paired = next?.family === (topFirst ? 'D_SQ_' : 'U_SQ_')
      const other = paired ? next.amount : 0
      steps.push(topFirst ? `(${move.amount}, ${other})` : `(${other}, ${move.amount})`)
      if (paired) i += 1
    } else {
      // The Square-1 slice is its own inverse.
      steps.push(move.family === '_SLASH_' && move.amount === -1 ? '/' : String(move))
    }
  }
  return steps
}

export function normalizeFormula(solved: KPattern, { puzzle = '3x3', setup, alg, played }: FormulaState) {
  const progress = new Alg(played ?? '')
  if (alg === undefined) {
    const start = new Alg(setup ?? '')
    if (setup?.trim() && start.experimentalLeafMoves().next().done) throw new Error('Setup has no moves')
    return { recognition: start.concat(progress), colorGrip: new Alg() }
  }
  const moves = new Alg(alg)
  if (moves.experimentalLeafMoves().next().done) throw new Error('Formula has no moves')
  if (puzzle !== '3x3') return { recognition: moves.invert().concat(progress), colorGrip: new Alg() }
  // Keep the starting centers fixed even if the formula ends in a different grip.
  const endCenters = centerKey(solved.applyAlg(moves))
  const endGrip = solvedGrips.find((rotation) => centerKey(solved.applyAlg(rotation)) === endCenters)
  if (endGrip === undefined) throw new Error('Unrecognized formula grip')
  return { recognition: new Alg(endGrip).concat(moves.invert()).concat(progress), colorGrip: yellowUp }
}

export async function getFormulaPreview(state: FormulaState) {
  if (!hasFormulaState(state)) throw new Error('No formula state to preview')
  const { info, loader } = getFormulaPuzzle(state.puzzle)
  const [puzzle, mask] = await Promise.all([loader.kpuzzle(), getFormulaMask(state.stickering, info.id)])
  const solved = puzzle.defaultPattern()
  const { recognition, colorGrip } = normalizeFormula(solved, state)
  const setup = colorGrip.concat(recognition)
  // Validate against the selected puzzle before creating a 3D player.
  solved.applyAlg(setup)
  if (info.id !== '3x3' || !state.alg) return { setup, mask }

  // In 2D the grip remaps colors independently of the mask. In 3D masks are
  // attached to the native stickers, so transfer each mask to its new color source.
  const grip = solved.applyAlg(colorGrip)
  const orbits = Object.fromEntries(Object.entries(mask.orbits).map(([orbit, { pieces }]) => {
    const remapped: typeof pieces = Array(pieces.length).fill(null)
    const { numOrientations } = puzzle.lookupOrbitDefinition(orbit)
    pieces.forEach((piece, at) => {
      const [destination] = stickerAt(grip, orbit, at, 0)
      if (!piece) return
      const facelets = [...piece.facelets]
      for (let side = 0; side < numOrientations; side += 1) {
        const [, mappedSide] = stickerAt(grip, orbit, at, side)
        facelets[mappedSide] = piece.facelets[side]
      }
      remapped[destination] = { facelets }
    })
    return [orbit, { pieces: remapped }]
  }))
  return { setup, mask: { ...mask, orbits } }
}
