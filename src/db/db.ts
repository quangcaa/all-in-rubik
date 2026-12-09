import Dexie, { type EntityTable, type Transaction } from 'dexie'
import type { AcademyAssessment, AcademyProgress, AlgProgress, Session, Solve, TrainerResult } from '../lib/types'
import type { EventId } from '../lib/events'
import { EMPTY_TRAINER_CATALOG, readLegacyTrainerCatalog, type TrainerCatalog } from '../features/trainer/catalog'

const TRAINER_CATALOG_ID = 'catalog'
type TrainerCatalogRecord = { id: typeof TRAINER_CATALOG_ID; catalog: TrainerCatalog }

export const db = new Dexie('all-in-rubik') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  solves: EntityTable<Solve, 'id'>
  algProgress: EntityTable<AlgProgress, 'caseId'>
  trainerResults: EntityTable<TrainerResult, 'id'>
  academyProgress: EntityTable<AcademyProgress, 'lessonId'>
  academyAssessments: EntityTable<AcademyAssessment, 'id'>
  trainerCatalog: EntityTable<TrainerCatalogRecord, 'id'>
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

export type SessionOperation =
  | { kind: 'move'; destinationId: string; solveIds: string[] }
  | { kind: 'split'; name: string; solveIds: string[] }
  | { kind: 'merge'; destinationId: string; confirmed: true }

export function updateSessionSolves(sourceId: string, operation: SessionOperation): Promise<Session> {
  return db.transaction('rw', db.sessions, db.solves, async () => {
    const source = await db.sessions.get(sourceId)
    if (!source) throw new Error('The source session no longer exists.')
    let destination: Session
    let solves: Solve[]
    if (operation.kind === 'merge') {
      if (!operation.confirmed) throw new Error('Confirm the merge first.')
      solves = await solvesOfSession(sourceId)
    } else {
      const ids = [...new Set(operation.solveIds)]
      if (!ids.length) throw new Error('Select at least one solve.')
      const selected = await db.solves.bulkGet(ids)
      if (!selected.every((solve): solve is Solve => solve?.sessionId === sourceId)) {
        throw new Error('Some selected solves no longer belong to this session. Reopen the dialog and try again.')
      }
      solves = selected
    }

    if (operation.kind === 'split') {
      const name = operation.name.trim()
      if (!name || name.length > 30) throw new Error('Enter a session name of 1–30 characters.')
      if (solves.length >= await db.solves.where('sessionId').equals(sourceId).count()) {
        throw new Error('Leave at least one solve in the original session to split it.')
      }
      destination = await createSession(name, source.event)
    } else {
      const existing = await db.sessions.get(operation.destinationId)
      if (!existing || existing.id === sourceId || existing.event !== source.event) {
        throw new Error('Choose another session for the same event.')
      }
      destination = existing
    }

    await db.solves.bulkPut(solves.map((solve) => ({ ...solve, sessionId: destination.id })))
    if (operation.kind === 'merge') await db.sessions.delete(sourceId)
    return destination
  })
}

export function solvesOfSession(sessionId: string) {
  return db.solves.where('[sessionId+createdAt]').between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey]).toArray()
}
