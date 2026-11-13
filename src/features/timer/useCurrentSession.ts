import { useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, ensureDefaultSession, solvesOfSession } from '../../db/db'
import { useSettings } from '../../store/settings'
import { effectiveTime } from '../../lib/format'
import type { Session, Solve } from '../../lib/types'

let ensuring: Promise<Session[]> | null = null

/** Session đang chọn + toàn bộ lần giải của nó (tự cập nhật khi DB thay đổi) */
export function useCurrentSession() {
  const currentId = useSettings((s) => s.currentSessionId)
  const setSetting = useSettings((s) => s.set)
  const sessions = useLiveQuery(() => db.sessions.orderBy('order').toArray(), [])

  useEffect(() => {
    if (!sessions) return
    if (currentId && sessions.some((s) => s.id === currentId)) return
    // StrictMode chạy effect 2 lần: dùng chung một promise để không tạo trùng session
    ensuring ??= ensureDefaultSession().finally(() => (ensuring = null))
    ensuring.then((list) => setSetting('currentSessionId', list[0].id))
  }, [sessions, currentId, setSetting])

  const session = sessions?.find((s) => s.id === currentId) ?? null
  const solves: Solve[] = useLiveQuery(() => (session ? solvesOfSession(session.id) : []), [session?.id]) ?? []
  const times = useMemo(() => solves.map(effectiveTime), [solves])

  return {
    sessions: sessions ?? [],
    session,
    solves,
    times,
    setCurrent: (id: string) => setSetting('currentSessionId', id),
  }
}
