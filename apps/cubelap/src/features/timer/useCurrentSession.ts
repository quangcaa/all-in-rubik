import { useCallback, useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, ensureDefaultSession, solvesOfSession } from '../../db/db'
import { useSettings } from '../../store/settings'
import { effectiveTime } from '@rubik/shared/lib/format'
import type { Session, Solve } from '@rubik/shared/lib/types'

let ensuring: Promise<Session[]> | null = null
// Mảng rỗng dùng chung để memo phía dưới không bị phá khi query đang tải
const NO_SESSIONS: Session[] = []
const NO_SOLVES: Solve[] = []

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
    let active = true
    void ensuring.then((list) => {
      if (!active || useSettings.getState().currentSessionId !== currentId || list.some((item) => item.id === currentId)) return
      setSetting('currentSessionId', list[0].id)
    })
    return () => { active = false }
  }, [sessions, currentId, setSetting])

  const session = sessions?.find((s) => s.id === currentId) ?? null
  const solves: Solve[] = useLiveQuery(() => (session ? solvesOfSession(session.id) : NO_SOLVES), [session?.id]) ?? NO_SOLVES
  const times = useMemo(() => solves.map(effectiveTime), [solves])
  const setCurrent = useCallback((id: string) => setSetting('currentSessionId', id), [setSetting])

  return { sessions: sessions ?? NO_SESSIONS, session, solves, times, setCurrent }
}
