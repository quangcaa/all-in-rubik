import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { F2L_CASES } from '@rubik/shared/data/algs/f2l.ts'
import { OLL_CASES } from '@rubik/shared/data/algs/oll.ts'
import { PLL_CASES } from '@rubik/shared/data/algs/pll.ts'
import type { AlgCase } from '@rubik/shared/data/algs/types.ts'

const puzzleId = '3x3'
const migrations = [function importInitialCatalog(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE puzzles (
      id TEXT PRIMARY KEY
    ) STRICT;
    CREATE TABLE catalog_sets (
      key INTEGER PRIMARY KEY,
      puzzle_id TEXT NOT NULL REFERENCES puzzles(id),
      id TEXT NOT NULL,
      position INTEGER NOT NULL,
      UNIQUE (puzzle_id, id),
      UNIQUE (puzzle_id, position)
    ) STRICT;
    CREATE TABLE catalog_cases (
      key INTEGER PRIMARY KEY,
      set_key INTEGER NOT NULL REFERENCES catalog_sets(key),
      id TEXT NOT NULL,
      position INTEGER NOT NULL,
      name TEXT NOT NULL,
      group_id TEXT NOT NULL,
      setup TEXT,
      corner TEXT,
      edge TEXT,
      corner_ori INTEGER,
      edge_ori INTEGER,
      stickering TEXT,
      description TEXT,
      recognition TEXT,
      UNIQUE (set_key, id),
      UNIQUE (set_key, position)
    ) STRICT;
    CREATE TABLE catalog_variants (
      case_key INTEGER NOT NULL REFERENCES catalog_cases(key),
      position INTEGER NOT NULL,
      notation TEXT NOT NULL,
      PRIMARY KEY (case_key, position)
    ) STRICT;
  `)

  db.prepare('INSERT INTO puzzles (id) VALUES (?)').run(puzzleId)
  const insertSet = db.prepare('INSERT INTO catalog_sets (puzzle_id, id, position) VALUES (?, ?, ?)')
  const insertCase = db.prepare(`
    INSERT INTO catalog_cases (
      set_key, id, position, name, group_id, setup, corner, edge,
      corner_ori, edge_ori, stickering, description, recognition
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertVariant = db.prepare('INSERT INTO catalog_variants (case_key, position, notation) VALUES (?, ?, ?)')
  const sets = [['f2l', F2L_CASES], ['oll', OLL_CASES], ['pll', PLL_CASES]] as const

  sets.forEach(([id, cases], setPosition) => {
    const setKey = insertSet.run(puzzleId, id, setPosition).lastInsertRowid
    cases.forEach((entry, position) => {
      const caseKey = insertCase.run(
        setKey, entry.id, position, entry.name, entry.group, entry.setup ?? null,
        entry.corner ?? null, entry.edge ?? null, entry.cornerOri ?? null, entry.edgeOri ?? null,
        entry.stickering ?? null, entry.description ?? null, entry.recognition ?? null,
      ).lastInsertRowid
      entry.algs.forEach((notation, index) => insertVariant.run(caseKey, index, notation))
    })
  })
}]

function migrate(db: DatabaseSync) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const version = db.prepare('PRAGMA user_version').get()?.user_version as number
    if (version < 0 || version > migrations.length) {
      throw new Error(`Unsupported CubeLore catalog schema version: ${version}`)
    }
    for (let index = version; index < migrations.length; index++) {
      migrations[index](db)
      db.exec(`PRAGMA user_version = ${index + 1}`)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const selectCases = `
  SELECT c.id, s.id AS "set", c.name, c.group_id AS "group",
    (SELECT json_group_array(notation ORDER BY position)
      FROM catalog_variants WHERE case_key = c.key) AS algs,
    c.setup, c.corner, c.edge, c.corner_ori AS cornerOri, c.edge_ori AS edgeOri,
    c.stickering, c.description, c.recognition
  FROM catalog_cases c JOIN catalog_sets s ON s.key = c.set_key
  WHERE s.puzzle_id = ? AND s.id = ?
`

type CaseRow = {
  [K in keyof AlgCase]-?: K extends 'algs' ? string : undefined extends AlgCase[K] ? NonNullable<AlgCase[K]> | null : AlgCase[K]
}

function toCase(row: CaseRow): AlgCase {
  const { id, set, name, group, algs, ...optional } = row
  return {
    id, set, name, group, algs: JSON.parse(algs),
    ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value !== null)),
  }
}

export function openCatalog(databasePath = process.env.CUBELORE_DB_PATH ?? join(homedir(), '.cubelore', 'catalog.sqlite')) {
  if (!databasePath.trim() || databasePath.includes('\0')) {
    throw new Error('CUBELORE_DB_PATH must be a non-empty SQLite file path or :memory:')
  }
  const location = databasePath === ':memory:' ? databasePath : resolve(databasePath)
  if (location !== ':memory:') mkdirSync(dirname(location), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(location)
  try {
    db.exec('PRAGMA busy_timeout = 5000')
    migrate(db)
    const findSet = db.prepare('SELECT 1 FROM catalog_sets WHERE puzzle_id = ? AND id = ?')
    const list = db.prepare(`${selectCases} ORDER BY c.position`)
    const detail = db.prepare(`${selectCases} AND c.id = ?`)
    return {
      close: () => db.close(),
      listCases(set: string) {
        if (findSet.get(puzzleId, set)) return (list.all(puzzleId, set) as CaseRow[]).map(toCase)
      },
      findCase(set: string, id: string) {
        const row = detail.get(puzzleId, set, id) as CaseRow | undefined
        if (row) return toCase(row)
      },
    }
  } catch (error) {
    db.close()
    throw error
  }
}
