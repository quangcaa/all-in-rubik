import { db, readTrainerCatalog, uid, writeTrainerCatalog } from './db'
import { exportPreferences, parsePreferences, useSettings } from '../store/settings'
import type { AcademyAssessment, AcademyProgress, AlgProgress, CubeLoreProgressFile, Penalty, Session, Solve, TrainerResult } from '@rubik/shared/lib/types'
import { mergeTrainerCatalog, parseTrainerCatalog, type TrainerCatalog } from '../features/trainer/catalog'
import type { EventId } from '@rubik/shared/lib/events'

export interface BackupFile {
  app: 'cubelap'
  version: 1
  trainerCatalog: TrainerCatalog
  preferences: ReturnType<typeof exportPreferences>
  exportedAt: number
  sessions: Session[]
  solves: Solve[]
  algProgress: AlgProgress[]
  trainerResults: TrainerResult[]
}

type ImportBackup = Pick<BackupFile, 'sessions' | 'solves'> & Partial<Pick<BackupFile, 'algProgress' | 'trainerResults'>> & {
  app: BackupFile['app'] | 'all-in-rubik'
  version: number
  trainerCatalog?: unknown
  preferences?: unknown
}

const backupTables = () => [db.sessions, db.solves, db.algProgress, db.trainerResults]

export async function exportAll(): Promise<BackupFile> {
  return db.transaction('r', [...backupTables(), db.trainerCatalog], async () => {
    const [sessions, solves, algProgress, trainerResults, trainerCatalog] = await Promise.all([
      db.sessions.toArray(), db.solves.toArray(), db.algProgress.toArray(), db.trainerResults.toArray(), readTrainerCatalog(),
    ])
    return { app: 'cubelap', version: 1, trainerCatalog, preferences: exportPreferences(), exportedAt: Date.now(), sessions, solves, algProgress, trainerResults }
  })
}

export function exportCubeLoreProgress(): Promise<CubeLoreProgressFile> {
  const progress = db.table<AcademyProgress, string>('academyProgress')
  const assessments = db.table<AcademyAssessment, string>('academyAssessments')
  return db.transaction('r', db.algProgress, progress, assessments, async () => {
    const [algProgress, academyProgress, academyAssessments] = await Promise.all([
      db.algProgress.toArray(), progress.toArray(), assessments.toArray(),
    ])
    return { app: 'cubelore', version: 1, exportedAt: Date.now(), algProgress, academyProgress, academyAssessments }
  })
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export interface ImportSummary {
  sessions: number
  solves: number
}

/** Nhận diện định dạng và nhập: bản sao lưu của app hoặc file xuất từ csTimer */
export async function importFile(text: string, mode: 'merge' | 'replace'): Promise<ImportSummary> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('File is not valid JSON.')
  }
  if (isBackup(data)) return importBackup(data, mode)
  if (isCsTimer(data)) return importCsTimer(data, mode)
  throw new Error('Unrecognized file format (supports CubeLap backups, legacy All in Rubik backups, and csTimer).')
}

function isBackup(d: unknown): d is ImportBackup {
  if (!d || typeof d !== 'object') return false
  const { app, sessions } = d as Partial<ImportBackup>
  return (app === 'cubelap' || app === 'all-in-rubik') && Array.isArray(sessions)
}

async function importBackup(d: ImportBackup, mode: 'merge' | 'replace'): Promise<ImportSummary> {
  const cubeLap = d.app === 'cubelap'
  if (cubeLap ? d.version !== 1 : ![1, 2, 3, 4].includes(d.version)) throw new Error('Unsupported backup version.')
  if (!Array.isArray(d.solves) || (d.algProgress !== undefined && !Array.isArray(d.algProgress)) || (d.trainerResults !== undefined && !Array.isArray(d.trainerResults))) throw new Error('Invalid backup tables.')
  const trainerCatalog = cubeLap || d.version === 4 ? parseTrainerCatalog(d.trainerCatalog) : null
  const preferences = d.preferences === undefined ? null : parsePreferences(d.preferences)
  const tables = backupTables()
  await db.transaction('rw', trainerCatalog ? [...tables, db.trainerCatalog] : tables, async () => {
    if (mode === 'replace') await Promise.all(tables.map((table) => table.clear()))
    await db.sessions.bulkPut(d.sessions)
    await db.solves.bulkPut(d.solves)
    await db.algProgress.bulkPut(d.algProgress ?? [])
    await db.trainerResults.bulkPut(d.trainerResults ?? [])
    if (trainerCatalog) {
      await writeTrainerCatalog(mode === 'merge' ? mergeTrainerCatalog(await readTrainerCatalog(), trainerCatalog) : trainerCatalog)
    }
  })
  if (preferences) useSettings.setState(preferences)
  return { sessions: d.sessions.length, solves: d.solves.length }
}

// ---------- csTimer ----------
// Định dạng: { session1: [[[penalty, time], scramble, comment, timestampSec, moves?], ...], ..., properties: { sessionData: "<json>" } }
// penalty: 0 = OK, 2000 = +2, -1 = DNF

type CsSolve = [[number, number], string, string, number, ...unknown[]]

function isCsTimer(d: unknown): d is Record<string, unknown> {
  return !!d && typeof d === 'object' && Object.keys(d).some((k) => /^session\d+$/.test(k))
}

const CS_SCRAMBLE_MAP: [RegExp, EventId][] = [
  [/^444(?:bld|bf|ni)/i, '444bf'],
  [/^555(?:bld|bf|ni)/i, '555bf'],
  [/^333(?:mbf|mbld)/i, '333mbf'],
  [/^333mirror/i, '333mirror'],
  [/^222/, '222'],
  [/^444/, '444'],
  [/^555/, '555'],
  [/^666/, '666'],
  [/^777/, '777'],
  [/^333ni|^333bf|bld/i, '333bf'],
  [/^333oh/, '333oh'],
  [/^333fm/, '333fm'],
  [/^pyr/, 'pyram'],
  [/^skb/, 'skewb'],
  [/^mgm|^minx/, 'minx'],
  [/^sq/, 'sq1'],
  [/^clk/, 'clock'],
]

export function csScrTypeToEvent(scrType: string | undefined): EventId {
  if (!scrType) return '333'
  for (const [re, ev] of CS_SCRAMBLE_MAP) if (re.test(scrType)) return ev
  return '333'
}

export function parseCsSolve(raw: CsSolve, sessionId: string): Solve | null {
  if (!Array.isArray(raw) || !Array.isArray(raw[0])) return null
  const [[pen, time], scramble, comment, ts] = raw
  if (typeof time !== 'number') return null
  const penalty: Penalty = pen === -1 ? 'DNF' : pen === 2000 ? '+2' : 'none'
  return {
    id: uid(),
    sessionId,
    time,
    penalty,
    scramble: typeof scramble === 'string' ? scramble : '',
    comment: typeof comment === 'string' && comment ? comment : undefined,
    createdAt: typeof ts === 'number' ? ts * 1000 : Date.now(),
  }
}

async function importCsTimer(d: Record<string, unknown>, mode: 'merge' | 'replace'): Promise<ImportSummary> {
  let meta: Record<string, { name?: string | number; opt?: { scrType?: string }; rank?: number }> = {}
  const props = d.properties as { sessionData?: string | object } | undefined
  if (props?.sessionData) {
    try {
      meta = typeof props.sessionData === 'string' ? JSON.parse(props.sessionData) : (props.sessionData as typeof meta)
    } catch {
      meta = {}
    }
  }

  const keys = Object.keys(d)
    .filter((k) => /^session\d+$/.test(k))
    .sort((a, b) => Number(a.slice(7)) - Number(b.slice(7)))

  const sessions: Session[] = []
  const solves: Solve[] = []
  const lastOrder = mode === 'merge' ? ((await db.sessions.orderBy('order').last())?.order ?? 0) : 0

  keys.forEach((key, i) => {
    let list = d[key]
    if (typeof list === 'string') {
      try {
        list = JSON.parse(list)
      } catch {
        list = []
      }
    }
    if (!Array.isArray(list) || list.length === 0) return
    const num = key.slice(7)
    const m = meta[num] ?? {}
    const session: Session = {
      id: uid(),
      name: `csTimer: ${m.name ?? num}`,
      event: csScrTypeToEvent(m.opt?.scrType),
      createdAt: Date.now(),
      order: lastOrder + (m.rank ?? i + 1),
    }
    sessions.push(session)
    for (const raw of list as CsSolve[]) {
      const s = parseCsSolve(raw, session.id)
      if (s) solves.push(s)
    }
  })

  await db.transaction('rw', db.sessions, db.solves, async () => {
    if (mode === 'replace') await Promise.all([db.sessions.clear(), db.solves.clear()])
    await db.sessions.bulkAdd(sessions)
    await db.solves.bulkAdd(solves)
  })
  return { sessions: sessions.length, solves: solves.length }
}

/** Xuất một session sang định dạng csTimer để có thể nhập ngược vào csTimer */
export async function exportSessionCsTimer(sessionId: string) {
  const session = await db.sessions.get(sessionId)
  const solves = await db.solves.where('sessionId').equals(sessionId).sortBy('createdAt')
  const pen = (p: Penalty) => (p === 'DNF' ? -1 : p === '+2' ? 2000 : 0)
  return {
    session1: solves.map((s) => [[pen(s.penalty), s.time], s.scramble, s.comment ?? '', Math.floor(s.createdAt / 1000)]),
    properties: {
      sessionData: JSON.stringify({ 1: { name: session?.name ?? 'All in Rubik', opt: { scrType: session?.event ?? '333' } } }),
    },
  }
}

/** Xuất CSV đơn giản để mở bằng Excel/Sheets */
export function solvesToCsv(solves: Solve[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  const rows = solves.map((s, i) =>
    [i + 1, (s.time / 1000).toFixed(3), s.penalty, esc(s.scramble), esc(s.comment ?? ''), new Date(s.createdAt).toISOString()].join(','),
  )
  return ['No,Time,Penalty,Scramble,Comment,Date', ...rows].join('\n')
}
