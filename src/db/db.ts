import Dexie, { type EntityTable } from 'dexie'
import type { AcademyAssessment, AcademyProgress, AlgProgress, Session, Solve, TrainerResult } from '../lib/types'
import type { EventId } from '../lib/events'

export const db = new Dexie('all-in-rubik') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  solves: EntityTable<Solve, 'id'>
  algProgress: EntityTable<AlgProgress, 'caseId'>
  trainerResults: EntityTable<TrainerResult, 'id'>
  academyProgress: EntityTable<AcademyProgress, 'lessonId'>
  academyAssessments: EntityTable<AcademyAssessment, 'id'>
}

db.version(1).stores({
  sessions: 'id, order',
  solves: 'id, sessionId, [sessionId+createdAt], createdAt',
  algProgress: 'caseId, status',
  trainerResults: 'id, caseId, createdAt',
})

db.version(2).stores({
  academyProgress: 'lessonId, status, updatedAt',
  academyAssessments: 'id, lessonId, createdAt',
})

export const uid = () => crypto.randomUUID()

export async function createSession(name: string, event: EventId): Promise<Session> {
  const last = await db.sessions.orderBy('order').last()
  const session: Session = { id: uid(), name, event, createdAt: Date.now(), order: (last?.order ?? 0) + 1 }
  await db.sessions.add(session)
  return session
}

/** Đảm bảo luôn có ít nhất một session, trả về danh sách đã sắp xếp */
export async function ensureDefaultSession(): Promise<Session[]> {
  const count = await db.sessions.count()
  if (count === 0) await createSession('Session 1', '333')
  return db.sessions.orderBy('order').toArray()
}

export async function deleteSession(id: string) {
  await db.transaction('rw', db.sessions, db.solves, async () => {
    await db.solves.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}

export function solvesOfSession(sessionId: string) {
  return db.solves.where('[sessionId+createdAt]').between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey]).toArray()
}
