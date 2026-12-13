import { createServer, type ServerResponse } from 'node:http'
import type { AlgCase } from '@rubik/shared/data/algs/types.ts'
import { openCatalog } from './catalog.ts'

const catalogRoute = /^\/api\/v1\/catalog\/([^/]+)\/([^/]+)(?:\/([^/]+))?\/?$/

type CatalogResponse = { cases: AlgCase[] } | { case: AlgCase } | { error: string }

function findCatalogEntry(catalog: ReturnType<typeof openCatalog>, path: string): CatalogResponse | undefined {
  const match = catalogRoute.exec(path)
  if (!match) return

  const [, puzzleSegment, setSegment, caseSegment] = match
  try {
    const puzzle = decodeURIComponent(puzzleSegment).toLowerCase()
    const set = decodeURIComponent(setSegment).toLowerCase()
    if (caseSegment === undefined) {
      const cases = catalog.listCases(puzzle, set)
      if (cases) return { cases }
    } else {
      const algCase = catalog.findCase(puzzle, set, decodeURIComponent(caseSegment))
      if (algCase) return { case: algCase }
    }
  } catch (error) {
    if (!(error instanceof URIError)) throw error
  }
}

function sendJson(response: ServerResponse, status: number, body: CatalogResponse) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

export function handleCatalogRequest(
  catalog: ReturnType<typeof openCatalog>,
  method: string | undefined,
  path: string,
  response: ServerResponse,
) {
  const entry = findCatalogEntry(catalog, path)
  if (!entry) return sendJson(response, 404, { error: 'Not found' })

  if (method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return sendJson(response, 405, { error: 'Method not allowed' })
  }

  sendJson(response, 200, entry)
}

export function createCatalogServer({ databasePath }: { databasePath?: string } = {}) {
  const catalog = openCatalog(databasePath)
  const server = createServer((request, response) => {
    handleCatalogRequest(catalog, request.method, (request.url ?? '').split('?', 1)[0], response)
  })
  server.once('close', catalog.close)
  return server
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? '5175')
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }

  createCatalogServer().listen(port, '127.0.0.1', () => {
    console.log(`CubeLore API listening on http://127.0.0.1:${port}`)
  })
}
