import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { after, before, test } from 'node:test'
import { ALG_SETS, F2L_CASES, OLL_CASES, PLL_CASES, casesOfSet } from '@rubik/shared/data/algs'
import { openCatalog } from './catalog.ts'
import { createCatalogServer } from './server.ts'

const sets = [
  ['F2L', F2L_CASES, 41],
  ['oLl', OLL_CASES, 57],
  ['PLL', PLL_CASES, 21],
] as const

async function listen(server: ReturnType<typeof createCatalogServer>) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return `http://127.0.0.1:${address.port}/api/v1/catalog`
}

function close(server: ReturnType<typeof createCatalogServer>) {
  return new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

const server = createCatalogServer({ databasePath: ':memory:' })
let apiUrl: string
let catalogUrl: string

before(async () => {
  apiUrl = await listen(server)
  catalogUrl = `${apiUrl}/3x3`
})
after(() => close(server))

for (const [set, cases, count] of sets) {
  test(`lists raw ${set} cases with unique stable IDs`, async () => {
    const response = await fetch(`${catalogUrl}/${set}?source=test`)

    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
    const body = await response.json()
    assert.deepEqual(body, { cases })
    assert.equal(body.cases.length, count)
    assert.equal(new Set(body.cases.map(({ id }) => id)).size, count)
  })

  test(`returns a raw ${set} case using its source ID`, async () => {
    const algCase = set === 'oLl' ? cases[1] : cases[0]
    const response = await fetch(`${catalogUrl}/${set}/${algCase.id}`)

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { case: algCase })
  })
}

test('lists all shared sets in their own puzzle and returns a non-3x3 case', async () => {
  for (const { puzzle, id } of ALG_SETS) {
    const response = await fetch(`${apiUrl}/${puzzle}/${id}`)
    assert.equal(response.status, 200, `${puzzle}/${id}`)
    assert.deepEqual(await response.json(), { cases: casesOfSet(id) }, `${puzzle}/${id}`)
  }

  const set = ALG_SETS.find(({ puzzle }) => puzzle === 'sq1')!
  const entry = casesOfSet(set.id)[0]
  const response = await fetch(`${apiUrl}/%73Q1/${set.id.toUpperCase()}/${encodeURIComponent(entry.id)}/`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { case: entry })
})

test('rejects sets and cases under the wrong puzzle', async () => {
  const set = ALG_SETS.find(({ puzzle }) => puzzle === '2x2')!
  const entry = casesOfSet(set.id)[0]
  for (const path of [`/3x3/${set.id}`, `/3x3/${set.id}/${entry.id}`, '/2x2/f2l', '/2x2/f2l/f2l-1', `/${set.puzzle}/${set.id}/f2l-1`]) {
    const response = await fetch(`${apiUrl}${path}`)
    assert.equal(response.status, 404, path)
    assert.deepEqual(await response.json(), { error: 'Not found' }, path)
  }
})

test('accepts encoded IDs and the optional trailing slash', async () => {
  const response = await fetch(`${catalogUrl}/%46%32%4C/f2l%2D1/?source=test`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { case: F2L_CASES[0] })
})

test('returns JSON 404 for unknown paths, sets, or case IDs', async () => {
  for (const path of ['', '/unknown', '/constructor', '/oll/missing', '/oll/f2l-1', '/f2l/F2L-1', '/f2l/%ZZ', '/%ZZ', '/f2l%00', '/f2l/f2l-1%00', '/f2l%2Foll', '/f2l/f2l-1/extra']) {
    const response = await fetch(`${catalogUrl}${path}`)
    assert.equal(response.status, 404, path)
    assert.deepEqual(await response.json(), { error: 'Not found' }, path)
  }
  for (const puzzle of ['unknown', '%ZZ', '3x3%00', '3x3%2F2x2']) {
    const response = await fetch(`${apiUrl}/${puzzle}/f2l`)
    assert.equal(response.status, 404, puzzle)
    assert.deepEqual(await response.json(), { error: 'Not found' }, puzzle)
  }
})

test('rejects non-GET requests only for existing list and detail routes', async () => {
  for (const path of ['/pll', '/pll/pll-t']) {
    const response = await fetch(`${catalogUrl}${path}`, { method: 'POST' })

    assert.equal(response.status, 405)
    assert.equal(response.headers.get('allow'), 'GET')
    assert.deepEqual(await response.json(), { error: 'Method not allowed' })
  }
  const missing = await fetch(`${catalogUrl}/pll/missing`, { method: 'POST' })
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('allow'), null)
  assert.deepEqual(await missing.json(), { error: 'Not found' })
})

test('migrates a v1 catalog and preserves legacy IDs, edits, and variants across reopen', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cubelore-catalog-'))
  const databasePath = join(dir, 'data', 'catalog.sqlite')
  const counts = (db: DatabaseSync) => ['puzzles', 'catalog_sets', 'catalog_cases', 'catalog_variants']
    .map((table) => db.prepare(`SELECT count(*) AS count FROM ${table}`).get()?.count)
  const allCases = ALG_SETS.flatMap(({ id }) => casesOfSet(id))
  const expectedCounts = [
    new Set(ALG_SETS.map(({ puzzle }) => puzzle)).size,
    ALG_SETS.length,
    allCases.length,
    allCases.reduce((count, entry) => count + entry.algs.length, 0),
  ]
  const originalVariant = OLL_CASES[1].algs[0]
  const updatedVariant = `${originalVariant} U`
  const legacyKey = (db: DatabaseSync) => db.prepare("SELECT key FROM catalog_cases WHERE id = 'oll-2'").get()?.key

  try {
    openCatalog(databasePath).close()

    let caseKey: ReturnType<typeof legacyKey>
    const db = new DatabaseSync(databasePath)
    try {
      assert.deepEqual(counts(db), expectedCounts)
      // V2 does not change the schema: remove its seed rows to recreate a v1 database.
      db.exec(`
        CREATE TEMP TABLE added_sets AS SELECT key FROM catalog_sets
          WHERE puzzle_id <> '3x3' OR id NOT IN ('f2l', 'oll', 'pll');
        DELETE FROM catalog_variants WHERE case_key IN (
          SELECT key FROM catalog_cases WHERE set_key IN (SELECT key FROM added_sets)
        );
        DELETE FROM catalog_cases WHERE set_key IN (SELECT key FROM added_sets);
        DELETE FROM catalog_sets WHERE key IN (SELECT key FROM added_sets);
        DELETE FROM puzzles WHERE id <> '3x3';
        PRAGMA user_version = 1;
      `)
      assert.deepEqual(counts(db).slice(0, 3), [1, 3, 119])
      caseKey = legacyKey(db)
      assert.equal(typeof caseKey, 'number')
      db.prepare("UPDATE catalog_cases SET name = ? WHERE id = 'oll-2'").run('Persisted OLL 2')
      db.prepare('UPDATE catalog_variants SET notation = ? WHERE case_key = ? AND position = 0').run(updatedVariant, caseKey!)
    } finally {
      db.close()
    }

    for (let reopen = 0; reopen < 2; reopen++) {
      const server = createCatalogServer({ databasePath })
      try {
        const url = await listen(server)
        const legacy = await fetch(`${url}/3x3/OLL/oll-2`)
        assert.equal(legacy.status, 200)
        assert.deepEqual(await legacy.json(), {
          case: { ...OLL_CASES[1], name: 'Persisted OLL 2', algs: [updatedVariant, ...OLL_CASES[1].algs.slice(1)] },
        })
        const { puzzle, id } = ALG_SETS.find(({ puzzle }) => puzzle === '2x2')!
        const added = await fetch(`${url}/${puzzle}/${id}`)
        assert.equal(added.status, 200)
        assert.deepEqual(await added.json(), { cases: casesOfSet(id) })
      } finally {
        await close(server)
      }

      const migrated = new DatabaseSync(databasePath)
      try {
        assert.equal(migrated.prepare('PRAGMA user_version').get()?.user_version, 2)
        assert.equal(legacyKey(migrated), caseKey)
        assert.deepEqual(counts(migrated), expectedCounts)
        assert.deepEqual(migrated.prepare('PRAGMA foreign_key_check').all(), [])
      } finally {
        migrated.close()
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('fails at startup on invalid database paths and unsupported schema versions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cubelore-catalog-'))
  try {
    for (const databasePath of ['', ' ', 'bad\0path']) {
      assert.throws(() => createCatalogServer({ databasePath }), /CUBELORE_DB_PATH/)
    }
    assert.throws(() => createCatalogServer({ databasePath: dir }), /unable to open database file/)

    const databasePath = join(dir, 'too-new.sqlite')
    const db = new DatabaseSync(databasePath)
    try {
      db.exec('PRAGMA user_version = 999')
    } finally {
      db.close()
    }
    assert.throws(() => createCatalogServer({ databasePath }), /Unsupported CubeLore catalog schema version: 999/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
