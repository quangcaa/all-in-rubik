import Dexie, { type EntityTable, type Transaction } from 'dexie'
import type { AlgProgress, Session, Solve, TrainerResult } from '@rubik/shared/lib/types'
import type { EventId } from '@rubik/shared/lib/events'
import { EMPTY_TRAINER_CATALOG, readLegacyTrainerCatalog, type TrainerCatalog } from '../features/trainer/catalog'

const TRAINER_CATALOG_ID = 'catalog'
type TrainerCatalogRecord = { id: typeof TRAINER_CATALOG_ID; catalog: TrainerCatalog }

export const db = new Dexie('all-in-rubik') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  solves: EntityTable<Solve, 'id'>
  algProgress: EntityTable<AlgProgress, 'caseId'>
  trainerResults: EntityTable<TrainerResult, 'id'>
  trainerCatalog: EntityTable<TrainerCatalogRecord, 'id'>
}

db.version(1).stores({
  sessions: 'id, order',
  solves: 'id, sessionId, [sessionId+createdAt], createdAt',
  algProgress: 'caseId, status',
  trainerResults: 'id, caseId, createdAt',
})

// Retain the legacy Academy stores so opening CubeLap does not remove their records.
db.version(2).stores({
  academyProgress: 'lessonId, status, updatedAt',
  academyAssessments: 'id, lessonId, createdAt',
})

db.version(3).stores({ trainerCatalog: 'id' }).upgrade(migrateTrainerCatalog)
db.on('populate', migrateTrainerCatalog)

async function migrateTrainerCatalog(transaction: Transaction) {
  const legacy = readLegacyTrainerCatalog()
  // Keep the legacy source intact; catalog reads use only the database after migration.
  if (legacy) await transaction.table<TrainerCatalogRecord>('trainerCatalog').put({ id: TRAINER_CATALOG_ID, catalog: legacy })
}

export async function readTrainerCatalog(): Promise<TrainerCatalog> {
  return (await db.trainerCatalog.get(TRAINER_CATALOG_ID))?.catalog ?? EMPTY_TRAINER_CATALOG
}

export function writeTrainerCatalog(catalog: TrainerCatalog) {
  return db.trainerCatalog.put({ id: TRAINER_CATALOG_ID, catalog })
}

export function updateTrainerCatalog(update: (catalog: TrainerCatalog) => TrainerCatalog) {
  return db.transaction('rw', db.trainerCatalog, async () => {
    await writeTrainerCatalog(update(await readTrainerCatalog()))
  })
}

export const uid = () => crypto.randomUUID()

export async function createSession(name: string, event: EventId): Promise<Session> {
  return db.transaction('rw', db.sessions, async () => {
    const last = await db.sessions.orderBy('order').last()
    const session: Session = { id: uid(), name, event, createdAt: Date.now(), order: (last?.order ?? 0) + 1 }
    await db.sessions.add(session)
    return session
  })
}

/** Đảm bảo luôn có ít nhất một session, trả về danh sách đã sắp xếp */
export async function ensureDefaultSession(): Promise<Session[]> {
  return db.transaction('rw', db.sessions, async () => {
    const count = await db.sessions.count()
    if (count === 0) await createSession('Session 1', '333')
    return db.sessions.orderBy('order').toArray()
  })
}

export async function deleteSession(id: string) {
  await db.transaction('rw', db.sessions, db.solves, async () => {
    await db.solves.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}

export function changeSessionEvent(id: string, event: EventId) {
  return db.transaction('rw', db.sessions, db.solves, async () => {
    const session = await db.sessions.get(id)
    if (!session || session.event === event) return
    if (await db.solves.where('sessionId').equals(id).count()) {
      throw new Error('Create a new session to switch events without mixing solves.')
    }
    await db.sessions.update(id, { event })
  })
}

export function solvesOfSession(sessionId: string) {
  return db.solves.where('[sessionId+createdAt]').between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey]).toArray()
}
