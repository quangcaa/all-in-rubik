import { parseTimeInput } from '@rubik/shared/lib/format'
import type { Penalty } from '@rubik/shared/lib/types'

export function manualResult(value: string, requireDecimal: boolean, penalty: Penalty) {
  const parsed = parseTimeInput(value, requireDecimal)
  if (penalty === 'DNF') return { time: parsed?.time ?? 0, penalty }
  if (!parsed) return null
  return { ...parsed, penalty: penalty === '+2' && parsed.penalty !== 'DNF' ? '+2' as const : parsed.penalty }
}
