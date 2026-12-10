import type { AlgSetId } from '../../lib/types'
import type { AlgCase, AlgGroup } from './types'
import { F2L_CASES, F2L_GROUPS } from './f2l.ts'
import { OLL_CASES, OLL_GROUPS } from './oll.ts'
import { PLL_CASES, PLL_GROUPS } from './pll.ts'

export const LEGACY_CASES: Record<AlgSetId, AlgCase[]> = Object.assign(Object.create(null), {
  f2l: F2L_CASES,
  oll: OLL_CASES,
  pll: PLL_CASES,
})

export const LEGACY_GROUPS: Record<AlgSetId, AlgGroup[]> = Object.assign(Object.create(null), {
  f2l: F2L_GROUPS,
  oll: OLL_GROUPS,
  pll: PLL_GROUPS,
})

export function casesOfSet(set: AlgSetId): AlgCase[] {
  return LEGACY_CASES[set] ?? []
}

export function groupsOfSet(set: AlgSetId): AlgGroup[] {
  return LEGACY_GROUPS[set] ?? []
}

let caseById: Map<string, AlgCase> | undefined

export function getCase(caseId: string): AlgCase | undefined {
  caseById ??= new Map(Object.values(LEGACY_CASES).flatMap((cases) => cases.map((entry) => [entry.id, entry] as const)))
  return caseById.get(caseId)
}

export function getGroupName(set: AlgSetId, groupId: string): string {
  return groupsOfSet(set).find((g) => g.id === groupId)?.name ?? groupId
}

/** Stickering mặc định khi xem case 3D */
export function stickeringOfSet(set: AlgSetId): string {
  if (set === 'f2l' || set === 'oll' || set === 'pll') return set.toUpperCase()
  return 'full'
}
