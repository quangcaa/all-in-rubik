import { ALG_SETS, casesOfSet, getPuzzle, groupsOfSet } from '@rubik/shared/data/algs'

export const normalizeSequence = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/[’′]/g, "'")
const normalizeLabel = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

export const searchIndex = ALG_SETS.flatMap((set) => {
  const groups = new Map(groupsOfSet(set.id).map(({ id, name }) => [id, name]))
  return casesOfSet(set.id).map((entry) => {
    const group = groups.get(entry.group) ?? entry.group
    const puzzle = getPuzzle(entry.puzzle)
    const labels = [entry.id, entry.name, entry.group, group, set.name, entry.puzzle, puzzle?.label ?? ''].map(normalizeLabel)
    return { entry, group, labels, set, sequences: entry.algs.map(normalizeSequence) }
  })
})

/** Matches case names/groups first, then any algorithm variant containing the sequence. */
export function searchCases(value: string) {
  const query = normalizeSequence(value)
  const labelQuery = normalizeLabel(query)
  return searchIndex.flatMap(({ entry, group, labels, set, sequences }) => {
    const variant = !query || (labelQuery && labels.some((text) => text.includes(labelQuery)))
      ? 0
      : sequences.findIndex((alg) => alg.includes(query))
    return variant < 0 ? [] : [{ entry, group, set, variant }]
  })
}
