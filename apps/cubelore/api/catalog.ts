import type { IncomingMessage, ServerResponse } from 'node:http'
import { openCatalog } from '../../cubelore-api/catalog.ts'
import { handleCatalogRequest } from '../../cubelore-api/server.ts'

// Vercel's filesystem is read-only, so the catalog is seeded in memory on each cold start.
const catalog = openCatalog(':memory:')

export default function handler(request: IncomingMessage, response: ServerResponse) {
  const path = new URL(request.url ?? '/', 'http://localhost').searchParams.get('path') ?? ''
  handleCatalogRequest(catalog, request.method, `/api/v1/catalog/${path}`, response)
}
