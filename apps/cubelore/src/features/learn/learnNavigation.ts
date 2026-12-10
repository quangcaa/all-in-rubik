import { BEGINNER_STEPS } from '@rubik/shared/data/beginner'
import type { AlgSetId, PuzzleId } from '@rubik/shared/data/algs'

export const CFOP_GROUPS = [
  { id: 'f2l', label: 'F2L' },
  { id: 'oll', label: 'OLL' },
  { id: 'pll', label: 'PLL' },
] as const
export const FORMULA_LANDING = '/learn/f2l'
export const puzzleHref = (puzzle: PuzzleId) => `/a/${puzzle}`
export const catalogHref = (puzzle: PuzzleId, set: AlgSetId, caseId?: string) => `${puzzleHref(puzzle)}/${set}${caseId ? `/${encodeURIComponent(caseId)}` : ''}`
export const isLegacySet = (puzzle: PuzzleId, set: AlgSetId) => puzzle === '3x3' && CFOP_GROUPS.some(({ id }) => id === set)
export const beginnerHref = (id: string) => `/learn/beginner#${id}`

export function beginnerStepId(search: string, hash: string) {
  const id = hash.slice(1) || new URLSearchParams(search).get('stage')
  return BEGINNER_STEPS.find((step) => step.id === id)?.id ?? BEGINNER_STEPS[0].id
}

export function resolveLearnLocation(pathname: string, search: string, hash: string) {
  if (/^\/learn\/beginner\/?$/i.test(pathname)) {
    return { method: 'beginner', group: beginnerStepId(search, hash) } as const
  }
  const group = CFOP_GROUPS.find(({ id }) => pathname.toLowerCase().split('/')[2] === id)
  return { method: 'cfop', group: group?.id ?? 'f2l' } as const
}

export function formulaRedirect(pathname: string, search: string, hash: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '')
  if (path === '/learn/lesson/cfop-cross') return beginnerHref('white-cross')
  if (path !== '/learn') return FORMULA_LANDING

  const query = new URLSearchParams(search)
  const method = query.get('method')
  const stage = query.get('stage')
  if (query.get('dashboard') === '1') return FORMULA_LANDING
  if (method === 'beginner') return beginnerHref(beginnerStepId(search, hash))
  if (method === 'cfop' && stage === 'cross') return beginnerHref('white-cross')
  return method === 'cfop' && CFOP_GROUPS.some(({ id }) => id === stage) ? `/learn/${stage}` : FORMULA_LANDING
}
