import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import type { AlgProgress, LearnStatus } from '../../lib/types'

export const STATUS_LABEL: Record<LearnStatus, string> = {
  unknown: 'Not learned',
  learning: 'Learning',
  learned: 'Learned',
}

export const FORMULA_STATUS_LABEL: Record<LearnStatus, string> = {
  unknown: 'Chưa học',
  learning: 'Đang học',
  learned: 'Đã thuộc',
}

export const STATUS_DOT: Record<LearnStatus, string> = {
  unknown: 'bg-[var(--app-muted)]',
  learning: 'bg-[var(--app-warning)]',
  learned: 'bg-[var(--app-success)]',
}

export function useAlgProgressMap(): Map<string, AlgProgress> {
  const list = useLiveQuery(() => db.algProgress.toArray(), [])
  return useMemo(() => new Map((list ?? []).map((p) => [p.caseId, p])), [list])
}

export async function saveAlgProgress(caseId: string, patch: Partial<AlgProgress>): Promise<void> {
  await db.transaction('rw', db.algProgress, async () => {
    const existing = await db.algProgress.get(caseId)
    await db.algProgress.put({
      caseId,
      status: existing?.status ?? 'unknown',
      chosenAlg: existing?.chosenAlg ?? 0,
      customAlg: existing?.customAlg,
      ...patch,
    })
  })
}

/** Render an algorithm in monospace with a subtle tint on inverse moves */
export function AlgText({ alg, className = '' }: { alg: string; className?: string }) {
  const tokens = alg.trim().split(/\s+/).filter(Boolean)
  return (
    <code className={`font-mono ${className}`}>
      {tokens.map((t, i) => (
        <span key={i} className={t.includes("'") ? 'text-[var(--app-danger)]' : ''}>
          {t}
          {i < tokens.length - 1 ? ' ' : ''}
        </span>
      ))}
    </code>
  )
}
