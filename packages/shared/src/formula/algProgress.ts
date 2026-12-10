import { useMemo } from 'react'
import type Dexie from 'dexie'
import type { EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import type { AlgProgress } from '../lib/types'

export function createAlgProgress(db: Dexie & { algProgress: EntityTable<AlgProgress, 'caseId'> }) {
  function useAlgProgressMap(): Map<string, AlgProgress> {
    const list = useLiveQuery(() => db.algProgress.toArray(), [])
    return useMemo(() => new Map((list ?? []).map((p) => [p.caseId, p])), [list])
  }

  async function saveAlgProgress(caseId: string, patch: Partial<AlgProgress>): Promise<void> {
    await db.transaction('rw', db.algProgress, async () => {
      const existing = await db.algProgress.get(caseId)
      await db.algProgress.put({
        caseId,
        status: existing?.status ?? 'unknown',
        chosenAlg: existing?.chosenAlg ?? 0,
        customAlg: existing?.customAlg,
        bookmarked: existing?.bookmarked,
        ...patch,
      })
    })
  }

  return { useAlgProgressMap, saveAlgProgress }
}
