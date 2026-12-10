import type { AlgSetId } from '../../lib/types'
import type { AlgCase, AlgGroup, AlgSetInfo, PuzzleId, PuzzleInfo } from './types'
import { CATALOG } from './catalog.generated.ts'
import { F2L_CASES, F2L_GROUPS } from './f2l.ts'
import { OLL_CASES, OLL_GROUPS } from './oll.ts'
import { PLL_CASES, PLL_GROUPS } from './pll.ts'
import { LEGACY_CASES, LEGACY_GROUPS } from './legacy.ts'

export type { AlgCase, AlgGroup, AlgSetId, AlgSetInfo, PuzzleId, PuzzleInfo }
export { getPuzzle, PUZZLES } from './puzzles.ts'
export { stickeringOfSet } from './legacy.ts'

export const CASES: Record<AlgSetId, AlgCase[]> = Object.assign(Object.create(null), LEGACY_CASES)
export const GROUPS: Record<AlgSetId, AlgGroup[]> = Object.assign(Object.create(null), LEGACY_GROUPS)

export const ALG_SETS: AlgSetInfo[] = [
  {
    id: 'f2l',
    puzzle: '3x3',
    name: 'F2L — First Two Layers',
    shortName: 'F2L',
    description:
      'Pair each corner with its edge and insert both layers at once. 41 cases grouped by where the pieces are.',
    count: F2L_CASES.length,
    color: 'emerald',
  },
  {
    id: 'oll',
    puzzle: '3x3',
    name: 'OLL — Orientation of Last Layer',
    shortName: 'OLL',
    description: 'Orient the whole last layer (yellow face) with a single algorithm. 57 cases.',
    count: OLL_CASES.length,
    color: 'sky',
  },
  {
    id: 'pll',
    puzzle: '3x3',
    name: 'PLL — Permutation of Last Layer',
    shortName: 'PLL',
    description: 'Permute the last layer once it is fully oriented. 21 cases.',
    count: PLL_CASES.length,
    color: 'violet',
  },
]

for (const { id, puzzle, name, cases, groups } of CATALOG) {
  CASES[id] = cases.map((entry) => ({ ...entry, set: id, puzzle }))
  GROUPS[id] = groups
  ALG_SETS.push({ id, puzzle, name, shortName: name, description: '', count: cases.length, color: 'sky' })
}

const caseById = new Map(Object.values(CASES).flatMap((cases) => cases.map((entry) => [entry.id, entry] as const)))

export function setsOfPuzzle(puzzle: PuzzleId): AlgSetInfo[] {
  return ALG_SETS.filter((set) => set.puzzle === puzzle)
}

export function isAlgSetId(value: string): value is AlgSetId {
  return Object.hasOwn(CASES, value)
}

export function casesOfSet(set: AlgSetId): AlgCase[] {
  return CASES[set] ?? []
}

export function groupsOfSet(set: AlgSetId): AlgGroup[] {
  return GROUPS[set] ?? []
}

export function getCase(caseId: string): AlgCase | undefined {
  return caseById.get(caseId)
}

export function getGroupName(set: AlgSetId, groupId: string): string {
  return groupsOfSet(set).find((g) => g.id === groupId)?.name ?? groupId
}

/** Case kế tiếp / trước đó trong cùng bộ (dùng để điều hướng ở trang chi tiết) */
export function neighbourCases(caseId: string): { prev?: AlgCase; next?: AlgCase } {
  const current = getCase(caseId)
  if (!current) return {}
  const list = CASES[current.set]
  const index = list.indexOf(current)
  return { prev: list[index - 1], next: list[index + 1] }
}

export { F2L_CASES, F2L_GROUPS, OLL_CASES, OLL_GROUPS, PLL_CASES, PLL_GROUPS }
