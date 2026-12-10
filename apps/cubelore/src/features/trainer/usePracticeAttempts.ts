import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../../db/db'
import type { PracticeAttempt } from './practice'

export function usePracticeAttempts() {
  const [attempts, setAttempts] = useState<PracticeAttempt[]>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const subscription = liveQuery(() => db.practiceAttempts.orderBy('createdAt').reverse().toArray()).subscribe({
      next: setAttempts,
      error: () => setError(true),
    })
    return () => subscription.unsubscribe()
  }, [])
  return { attempts, error }
}
