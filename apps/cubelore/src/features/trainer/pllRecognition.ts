import type { KPattern } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { casesOfSet } from '@rubik/shared/data/algs'
import { stickerAt } from '@rubik/shared/formula/formulaPattern'
import { aufMoves, preparePracticeCase } from './setups'

export const sideColors = ['lục', 'đỏ', 'lam', 'cam'] as const
type SideColor = (typeof sideColors)[number]
type SideRow = readonly [SideColor, SideColor, SideColor]
export type TwoSideView = readonly [SideRow, SideRow]
export type RecognitionCase = { id: string; name: string; views: TwoSideView[] }

// Sticker coordinates from cubing.js llSVG(): URF, UBR, ULB, UFL and UF, UR, UB, UL.
// Each face runs left-to-right when viewed from outside: F, R, B, L in clockwise order.
const corners = [[1, 0], [2, 1], [3, 2], [0, 3]] as const

function sideRow(pattern: KPattern, face: number): SideRow {
  const [left, side] = stickerAt(pattern, 'CORNERS', (face + 3) % 4, 1)
  const [edge] = stickerAt(pattern, 'EDGES', face, 1)
  const [right, rightSide] = stickerAt(pattern, 'CORNERS', face, 2)
  return [sideColors[corners[left][side - 1]], sideColors[edge], sideColors[corners[right][rightSide - 1]]]
}

export async function loadRecognitionCases(): Promise<RecognitionCase[]> {
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  return casesOfSet('pll').map((entry) => {
    const prepared = preparePracticeCase(solved, entry)
    if (!prepared) throw new Error(`Invalid PLL setup: ${entry.id}`)
    const pattern = solved.applyAlg(prepared.setup)
    const views = new Map<string, TwoSideView>()
    for (const auf of aufMoves) {
      const adjusted = pattern.applyAlg(auf)
      for (let face = 0; face < 4; face += 1) {
        const view = [sideRow(adjusted, face), sideRow(adjusted, (face + 1) % 4)] as const
        views.set(view.join('|'), view)
      }
    }
    return { id: entry.id, name: entry.name, views: [...views.values()] }
  })
}

export type RecognitionRound = { item: RecognitionCase; view: TwoSideView }

export function nextRecognitionRound(pool: RecognitionCase[], previous?: RecognitionRound): RecognitionRound | undefined {
  const candidates = pool.length > 1 ? pool.filter((item) => item !== previous?.item) : pool
  const item = candidates[Math.floor(Math.random() * candidates.length)]
  if (!item) return
  const views = item === previous?.item && item.views.length > 1 ? item.views.filter((view) => view !== previous.view) : item.views
  return { item, view: views[Math.floor(Math.random() * views.length)] }
}
