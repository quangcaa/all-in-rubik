import { getCase } from '@rubik/shared/data/algs'
import type { AlgSetId } from '@rubik/shared/lib/types'

export type PracticeAttempt = { id: string; caseId: string; set: AlgSetId; durationMs: number; createdAt: number }

export const practiceRule = 'Chỉ lưu lượt bấm giờ không mở gợi ý, có thời gian dương và được bạn xác nhận đã giải đúng. CubeLore không kiểm tra khối thật. Best là thời gian ngắn nhất; Avg là trung bình cộng của tất cả lượt đã lưu cho ca đó.'

export function validatePracticeAttempts(raw: unknown): PracticeAttempt[] {
  if (!Array.isArray(raw)) throw new Error('Dữ liệu luyện tập không hợp lệ.')
  const ids = new Set<string>()
  return raw.map((row: unknown) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Lượt luyện tập không hợp lệ.')
    const { id, caseId, set, durationMs, createdAt } = row as Record<string, unknown>
    const entry = typeof caseId === 'string' ? getCase(caseId) : undefined
    if (typeof id !== 'string' || !id.trim() || ids.has(id) || !entry || entry.set !== set
      || typeof durationMs !== 'number' || !Number.isSafeInteger(durationMs) || durationMs <= 0
      || typeof createdAt !== 'number' || !Number.isSafeInteger(createdAt) || createdAt <= 0 || createdAt > 8.64e15) {
      throw new Error('Lượt luyện tập không hợp lệ.')
    }
    ids.add(id)
    return { id, caseId: entry.id, set: entry.set, durationMs, createdAt }
  })
}

export function summarizeAttempts(attempts: readonly PracticeAttempt[]) {
  const summaries = new Map<string, { count: number; best: number; average: number }>()
  for (const { caseId, durationMs } of attempts) {
    const current = summaries.get(caseId)
    if (current) {
      current.count++
      current.best = Math.min(current.best, durationMs)
      current.average += (durationMs - current.average) / current.count
    } else {
      summaries.set(caseId, { count: 1, best: durationMs, average: durationMs })
    }
  }
  return summaries
}

export const formatPracticeTime = (ms?: number) => ms === undefined ? '—' : `${(ms / 1000).toFixed(3)} s`

export function trainerHref(set: AlgSetId, caseId?: string) {
  const query = new URLSearchParams({ set })
  if (caseId) query.set('case', caseId)
  return `/t?${query}`
}
