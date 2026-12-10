import type { AlgSetId } from '../../lib/types'
import type { AlgCase, AlgGroup, AlgSetInfo } from './types'
import { F2L_CASES, F2L_GROUPS } from './f2l'
import { OLL_CASES, OLL_GROUPS } from './oll'
import { PLL_CASES, PLL_GROUPS } from './pll'

export type { AlgCase, AlgGroup, AlgSetInfo }

export const CASES: Record<AlgSetId, AlgCase[]> = {
  f2l: F2L_CASES,
  oll: OLL_CASES,
  pll: PLL_CASES,
}

export const GROUPS: Record<AlgSetId, AlgGroup[]> = {
  f2l: F2L_GROUPS,
  oll: OLL_GROUPS,
  pll: PLL_GROUPS,
}

export const ALG_SETS: AlgSetInfo[] = [
  {
    id: 'f2l',
    name: 'F2L — First Two Layers',
    shortName: 'F2L',
    description:
      'Pair each corner with its edge and insert both layers at once. 41 cases grouped by where the pieces are.',
    count: F2L_CASES.length,
    color: 'emerald',
  },
  {
    id: 'oll',
    name: 'OLL — Orientation of Last Layer',
    shortName: 'OLL',
    description: 'Orient the whole last layer (yellow face) with a single algorithm. 57 cases.',
    count: OLL_CASES.length,
    color: 'sky',
  },
  {
    id: 'pll',
    name: 'PLL — Permutation of Last Layer',
    shortName: 'PLL',
    description: 'Permute the last layer once it is fully oriented. 21 cases.',
    count: PLL_CASES.length,
    color: 'violet',
  },
]

export function isAlgSetId(value: string): value is AlgSetId {
  return value === 'f2l' || value === 'oll' || value === 'pll'
}

export function casesOfSet(set: AlgSetId): AlgCase[] {
  return CASES[set]
}

export function groupsOfSet(set: AlgSetId): AlgGroup[] {
  return GROUPS[set]
}

export function getCase(caseId: string): AlgCase | undefined {
  for (const set of Object.keys(CASES) as AlgSetId[]) {
    const found = CASES[set].find((c) => c.id === caseId)
    if (found) return found
  }
  return undefined
}

export function getGroupName(set: AlgSetId, groupId: string): string {
  return GROUPS[set].find((g) => g.id === groupId)?.name ?? groupId
}

/** Stickering mặc định khi xem case 3D */
export function stickeringOfSet(set: AlgSetId): string {
  return set === 'f2l' ? 'F2L' : set === 'oll' ? 'OLL' : 'PLL'
}

/** Case kế tiếp / trước đó trong cùng bộ (dùng để điều hướng ở trang chi tiết) */
export function neighbourCases(caseId: string): { prev?: AlgCase; next?: AlgCase } {
  const current = getCase(caseId)
  if (!current) return {}
  const list = CASES[current.set]
  const index = list.findIndex((c) => c.id === caseId)
  return { prev: list[index - 1], next: list[index + 1] }
}

export { F2L_CASES, F2L_GROUPS, OLL_CASES, OLL_GROUPS, PLL_CASES, PLL_GROUPS }
