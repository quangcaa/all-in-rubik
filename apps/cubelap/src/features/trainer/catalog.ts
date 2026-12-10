import type { AlgCase } from '@rubik/shared/data/algs/types'

export const CUSTOM_GROUP = 'trainer-custom'
const CATALOG_KEY = 'air-trainer-catalog'
type StoredCustomCase = Omit<AlgCase, 'puzzle'> & { puzzle?: '3x3' }
export type TrainerCatalog = { view: 'grid' | 'list'; favorites: string[]; custom: StoredCustomCase[] }
export const EMPTY_TRAINER_CATALOG: TrainerCatalog = { view: 'grid', favorites: [], custom: [] }

const nonempty = (value: unknown): value is string => typeof value === 'string' && !!value.trim()

function validCase(value: unknown): value is StoredCustomCase {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<AlgCase>
  return nonempty(entry.id) && entry.id.startsWith(`${CUSTOM_GROUP}-`) && entry.group === CUSTOM_GROUP
    && (entry.puzzle === undefined || entry.puzzle === '3x3')
    && entry.set === 'oll' && nonempty(entry.name) && Array.isArray(entry.algs) && entry.algs.length > 0
    && entry.algs.every(nonempty) && (entry.setup === undefined || typeof entry.setup === 'string')
    && (entry.stickering === undefined || entry.stickering === 'full')
}

export function parseTrainerCatalog(value: unknown): TrainerCatalog {
  if (!value || typeof value !== 'object') throw new Error('Invalid Trainer catalog.')
  const { view, favorites, custom } = value as Partial<TrainerCatalog>
  if ((view !== 'grid' && view !== 'list') || !Array.isArray(favorites) || !favorites.every(nonempty)
    || !Array.isArray(custom) || !custom.every(validCase) || new Set(custom.map((entry) => entry.id)).size !== custom.length) {
    throw new Error('Invalid Trainer catalog.')
  }
  return { view, favorites: [...new Set(favorites)], custom }
}

export function readLegacyTrainerCatalog(): TrainerCatalog | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CATALOG_KEY) ?? 'null') as Partial<TrainerCatalog> | null
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null
    const favorites = Array.isArray(saved.favorites) ? saved.favorites.filter(nonempty) : []
    const custom = Array.isArray(saved.custom) ? saved.custom.filter(validCase) : []
    return {
      view: saved.view === 'list' ? 'list' : 'grid',
      favorites: [...new Set(favorites)],
      custom: [...new Map(custom.map((entry) => [entry.id, entry])).values()],
    }
  } catch {
    return null
  }
}

export function mergeTrainerCatalog(current: TrainerCatalog, incoming: TrainerCatalog): TrainerCatalog {
  const custom = new Map(current.custom.map((entry) => [entry.id, entry]))
  for (const entry of incoming.custom) custom.set(entry.id, entry)
  return { view: current.view, favorites: [...new Set([...current.favorites, ...incoming.favorites])], custom: [...custom.values()] }
}
