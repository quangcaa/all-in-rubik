import { Alg } from 'cubing/alg'
import { cube3x3x3 } from 'cubing/puzzles'
import type { KPattern } from 'cubing/kpuzzle'
import type { ExperimentalStickering } from 'cubing/twisty'

/** `played` holds the formula moves already executed on top of the starting state. */
export type FormulaState = { setup?: string; alg?: string; stickering?: string; played?: string }

const masks = new Map<string, ReturnType<typeof cube3x3x3.stickeringMask>>()
const solvedGrips = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((tilt) =>
  ['', 'y', 'y2', "y'"].map((turn) => `${tilt} ${turn}`.trim()),
)
const centerKey = (pattern: KPattern) => pattern.patternData.CENTERS.pieces.join()
const yellowUp = new Alg('x2')

export function getFormulaMask(stickering = 'full') {
  let mask = masks.get(stickering)
  if (!mask) {
    mask = cube3x3x3.stickeringMask(stickering as ExperimentalStickering)
    masks.set(stickering, mask)
  }
  return mask
}

export function stickerAt(pattern: KPattern, orbit: string, piece: number, face: number) {
  const { pieces, orientation } = pattern.patternData[orbit]
  const count = orbit === 'CORNERS' ? 3 : orbit === 'EDGES' ? 2 : 4
  return [pieces[piece], (count - orientation[piece] + face) % count] as const
}

/** Split a formula into single turns, expanding repeated groups such as `(R' D' R D)4`. */
export function formulaMoves(alg: string) {
  return [...new Alg(alg).expand().experimentalLeafMoves()].map(String)
}

export function normalizeFormula(solved: KPattern, { setup, alg, played }: FormulaState) {
  const progress = new Alg(played ?? '')
  if (!alg) return { recognition: new Alg(setup ?? '').concat(progress), colorGrip: new Alg() }
  const moves = new Alg(alg)
  // Keep the starting centers fixed even if the formula ends in a different grip.
  const endCenters = centerKey(solved.applyAlg(moves))
  const endGrip = solvedGrips.find((rotation) => centerKey(solved.applyAlg(rotation)) === endCenters)
  if (endGrip === undefined) throw new Error('Unrecognized formula grip')
  return { recognition: new Alg(endGrip).concat(moves.invert()).concat(progress), colorGrip: yellowUp }
}

export async function getFormulaPreview(state: FormulaState) {
  const [puzzle, mask] = await Promise.all([cube3x3x3.kpuzzle(), getFormulaMask(state.stickering)])
  const solved = puzzle.defaultPattern()
  const { recognition, colorGrip } = normalizeFormula(solved, state)
  if (!state.alg) return { setup: recognition, mask }

  // In 2D the grip remaps colors independently of the mask. In 3D masks are
  // attached to the native stickers, so transfer each mask to its new color source.
  const grip = solved.applyAlg(colorGrip)
  const orbits = Object.fromEntries(Object.entries(mask.orbits).map(([orbit, { pieces }]) => {
    const remapped: typeof pieces = Array(pieces.length).fill(null)
    pieces.forEach((piece, at) => {
      const [destination] = stickerAt(grip, orbit, at, 0)
      if (!piece) return
      const facelets = [...piece.facelets]
      const count = orbit === 'CORNERS' ? 3 : orbit === 'EDGES' ? 2 : 4
      for (let side = 0; side < count; side += 1) {
        const [, mappedSide] = stickerAt(grip, orbit, at, side)
        facelets[mappedSide] = piece.facelets[side]
      }
      remapped[destination] = { facelets }
    })
    return [orbit, { pieces: remapped }]
  }))
  return { setup: colorGrip.concat(recognition), mask: { ...mask, orbits } }
}
