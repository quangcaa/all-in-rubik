import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ALG_SETS, F2L_CASES, OLL_CASES, PLL_CASES, casesOfSet, type AlgCase } from '../../packages/shared/src/data/algs/index.ts'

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

  seedSets(db, [
    { puzzle: '3x3', id: 'f2l', cases: F2L_CASES },
    { puzzle: '3x3', id: 'oll', cases: OLL_CASES },
    { puzzle: '3x3', id: 'pll', cases: PLL_CASES },
  ])
}, function importSharedCatalog(db: DatabaseSync) {
  seedSets(db, ALG_SETS.map(({ puzzle, id }) => ({ puzzle, id, cases: casesOfSet(id) })))
}]

function seedSets(db: DatabaseSync, sets: { puzzle: string; id: string; cases: readonly AlgCase[] }[]) {
  const insertPuzzle = db.prepare('INSERT INTO puzzles (id) VALUES (?) ON CONFLICT (id) DO NOTHING')
  const insertSet = db.prepare(`
    INSERT INTO catalog_sets (puzzle_id, id, position)
    VALUES (?, ?, (SELECT coalesce(max(position) + 1, 0) FROM catalog_sets WHERE puzzle_id = ?))
    ON CONFLICT (puzzle_id, id) DO NOTHING
  `)
  const findSet = db.prepare('SELECT key FROM catalog_sets WHERE puzzle_id = ? AND id = ?')
  const insertCase = db.prepare(`
    INSERT INTO catalog_cases (
      set_key, id, name, group_id, setup, corner, edge,
      corner_ori, edge_ori, stickering, description, recognition, position
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      (SELECT coalesce(max(position) + 1, 0) FROM catalog_cases WHERE set_key = ?))
    ON CONFLICT (set_key, id) DO NOTHING
  `)
  const insertVariant = db.prepare('INSERT INTO catalog_variants (case_key, position, notation) VALUES (?, ?, ?)')

  for (const { puzzle, id, cases } of sets) {
    insertPuzzle.run(puzzle)
    const set = insertSet.run(puzzle, id, puzzle)
    const setKey = set.changes ? set.lastInsertRowid : findSet.get(puzzle, id)!.key as number
    for (const entry of cases) {
      const { changes, lastInsertRowid } = insertCase.run(
        setKey, entry.id, entry.name, entry.group, entry.setup ?? null,
        entry.corner ?? null, entry.edge ?? null, entry.cornerOri ?? null, entry.edgeOri ?? null,
        entry.stickering ?? null, entry.description ?? null, entry.recognition ?? null, setKey,
      )
      if (changes) entry.algs.forEach((notation, index) => insertVariant.run(lastInsertRowid, index, notation))
    }
  }
}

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
  SELECT c.id, s.id AS "set", s.puzzle_id AS puzzle, c.name, c.group_id AS "group",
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
  const { id, set, puzzle, name, group, algs, ...optional } = row
  return {
    id, set, puzzle, name, group, algs: JSON.parse(algs),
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
      listCases(puzzle: string, set: string) {
        if (findSet.get(puzzle, set)) return (list.all(puzzle, set) as CaseRow[]).map(toCase)
      },
      findCase(puzzle: string, set: string, id: string) {
        const row = detail.get(puzzle, set, id) as CaseRow | undefined
        if (row) return toCase(row)
      },
    }
  } catch (error) {
    db.close()
    throw error
  }
}
