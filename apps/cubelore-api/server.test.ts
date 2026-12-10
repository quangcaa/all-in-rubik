import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { after, before, test } from 'node:test'
import { F2L_CASES } from '@rubik/shared/data/algs/f2l.ts'
import { OLL_CASES } from '@rubik/shared/data/algs/oll.ts'
import { PLL_CASES } from '@rubik/shared/data/algs/pll.ts'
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
  return `http://127.0.0.1:${address.port}/api/v1/catalog/3x3`
}

function close(server: ReturnType<typeof createCatalogServer>) {
  return new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

const server = createCatalogServer({ databasePath: ':memory:' })
let catalogUrl: string

before(async () => { catalogUrl = await listen(server) })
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
  const unknownPuzzle = await fetch(`${catalogUrl.replace('/3x3', '/2x2')}/f2l`)
  assert.equal(unknownPuzzle.status, 404)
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

test('persists 119 cases and their variants across server reopen without re-importing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cubelore-catalog-'))
  const databasePath = join(dir, 'data', 'catalog.sqlite')
  try {
    const first = createCatalogServer({ databasePath })
    try {
      const url = await listen(first)
      const response = await fetch(`${url}/oll`)
      assert.deepEqual(await response.json(), { cases: OLL_CASES })
    } finally {
      await close(first)
    }

    const db = new DatabaseSync(databasePath)
    try {
      assert.equal(db.prepare('PRAGMA user_version').get()?.user_version, 1)
      assert.equal(db.prepare('SELECT count(*) AS count FROM puzzles').get()?.count, 1)
      assert.equal(db.prepare('SELECT count(*) AS count FROM catalog_sets').get()?.count, 3)
      assert.equal(db.prepare('SELECT count(*) AS count FROM catalog_cases').get()?.count, 119)
      const variantCount = sets.flatMap(([, cases]) => cases).reduce((count, entry) => count + entry.algs.length, 0)
      assert.equal(db.prepare('SELECT count(*) AS count FROM catalog_variants').get()?.count, variantCount)
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
      db.prepare('UPDATE catalog_cases SET name = ? WHERE id = ?').run('Persisted OLL 2', 'oll-2')
    } finally {
      db.close()
    }

    const reopened = createCatalogServer({ databasePath })
    try {
      const url = await listen(reopened)
      for (const [set, cases] of sets) {
        const response = await fetch(`${url}/${set}`)
        assert.equal(response.status, 200)
        assert.deepEqual(await response.json(), {
          cases: cases.map((entry) => entry.id === 'oll-2' ? { ...entry, name: 'Persisted OLL 2' } : entry),
        })
      }
    } finally {
      await close(reopened)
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
      db.exec('PRAGMA user_version = 2')
    } finally {
      db.close()
    }
    assert.throws(() => createCatalogServer({ databasePath }), /Unsupported CubeLore catalog schema version: 2/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
