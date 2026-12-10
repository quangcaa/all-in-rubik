// Usage: node packages/shared/src/data/algs/generate-catalog.mjs <export-root>
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'

const root = process.argv[2]
if (!root) throw new Error('Pass the directory containing data/index.json and data/pages.')
const read = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const puzzleIds = {
  '3x3': '3x3x3', '2x2': '2x2x2', '4x4': '4x4x4', '5x5': '5x5x5', '6x6': '6x6x6',
  sq1: 'square1', megaminx: 'megaminx', pyraminx: 'pyraminx', skewb: 'skewb',
}
const labels = {
  advancedf2l: 'Advanced F2L', antipll: 'Anti-PLL', cls: 'Corners Last Slot',
  ell: 'Edges of the Last Layer', eo4a: 'Edge Orientation (4a)', fruf: 'FRUF',
  sbls: 'Second Block Last Slot', sv: 'Summer Variation', wv: 'Winter Variation',
  ortegaoll: 'Ortega OLL', ortegapbl: 'Ortega PBL', eg1: 'EG-1', eg2: 'EG-2',
  ollparity: 'OLL Parity', pllparity: 'PLL Parity', l2e: 'Last Two Edges',
  l2c: 'Last Two Centers', '6x6l2e': 'Last Two Edges', '6x6l2c': 'Last Two Centers',
  sq1cs: 'Cube Shape', sq1co: 'Corner Orientation', sq1cp: 'Corner Permutation',
  sq1eo: 'Edge Orientation', sq1ep: 'Edge Permutation', sq1parity: 'Parity',
  sq1linpll: 'Lin PLL', sq1linparitypll: 'Lin Parity PLL', sq1linpll1: 'Lin PLL+1',
  l3e: 'Last Three Edges', l4e: 'Last Four Edges', sarahsadvanced: "Sarah's Advanced",
}
const slug = (label) => label.toLowerCase().replaceAll('+', ' plus ').replace(/-$/, ' minus')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const legacy = new Set(['f2l', 'oll', 'pll'])

function notation(raw, puzzle) {
  const text = (raw ?? '').trim()
  if (puzzle !== 'sq1') return text
  // Add tuple delimiters and separator spacing only; do not change any amount or slice.
  return text.replace(/\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|(-?\d+)\s*,\s*(-?\d+)/g,
    (_, a, b, c, d) => `(${a ?? c}, ${b ?? d})`).replace(/\s*\/\s*/g, ' / ').trim()
}

// Keep only notation, not annotations/comments embedded in an algorithm field.
function isNotation(text, puzzle) {
  if (puzzle === 'sq1') return /^(?:\(-?\d+, -?\d+\)|\/)(?: (?:\(-?\d+, -?\d+\)|\/))*$/.test(text)
  const moves = text.match(/[A-Za-z_]+/g) ?? []
  return !!moves.length && /^[A-Za-z0-9\s'()[\],:.*-]+$/.test(text) &&
    moves.every((move) => /^(?:[UDFBRLMESudfbrlxyzmes](?:w|v)?|[A-Za-z]{1,3})$/.test(move))
}

function transform(model, text) {
  try {
    const alg = new Alg(text)
    return { alg, move: model.algToTransformation(alg) }
  } catch {
    return undefined
  }
}

// cubing's Square-1 hyperorbit tracks 30° wedges independently; a slice may
// not cross the two wedges belonging to the same physical corner.
const square1Pieces = [0, 0, 2, 3, 3, 5, 6, 6, 8, 9, 9, 11, 12, 13, 13, 15, 16, 16, 18, 19, 19, 21, 22, 22]
const square1Cuts = [[5, 6], [11, 0], [17, 18], [23, 12]]

function solves(solved, puzzle, setup, solution) {
  if (puzzle !== 'sq1') {
    return solved.applyTransformation(setup.move.applyTransformation(solution.move)).isIdentical(solved)
  }
  let pattern = solved
  for (const { alg } of [setup, solution]) {
    for (const node of alg.childAlgNodes()) {
      const wedges = pattern.patternData.WEDGES.pieces
      if (node.toString() === '/' && square1Cuts.some(([a, b]) => square1Pieces[wedges[a]] === square1Pieces[wedges[b]])) {
        return false
      }
      pattern = pattern.applyAlg(new Alg([node]))
    }
  }
  return pattern.isIdentical(solved)
}

function verifyCase(model, source, puzzle) {
  const texts = [...new Set(source.algorithms.map(({ alg }) => notation(alg, puzzle)))]
    .filter((text) => isNotation(text, puzzle))
  const options = texts.map((text) => ({ text, parsed: transform(model, text) }))
  const solved = model.defaultPattern()
  let setup = notation(source.setup, puzzle)
  const sourceSetup = setup && isNotation(setup, puzzle) && transform(model, setup)
  const matches = (candidate) => options.filter(({ parsed }) => parsed && solves(solved, puzzle, candidate, parsed))
  let matching = sourceSetup ? matches(sourceSetup) : []
  if (matching.length) {
    return { algs: matching.slice(0, 3).map(({ text }) => text), setup, status: 'source setup' }
  }
  for (const { parsed } of options) {
    if (!parsed) continue
    setup = parsed.alg.invert().toString()
    const inverse = transform(model, setup)
    if (!inverse || !solves(solved, puzzle, inverse, parsed)) continue
    matching = matches(inverse)
    return { algs: matching.slice(0, 3).map(({ text }) => text), setup, status: 'inverse setup' }
  }
  if (sourceSetup) {
    const alg = sourceSetup.alg.invert().toString()
    const inverse = transform(model, alg)
    if (inverse && solves(solved, puzzle, sourceSetup, inverse)) {
      return { algs: [alg], setup: sourceSetup.alg.toString(), status: 'inverted source setup' }
    }
  }
  return { algs: texts.slice(0, 3), status: texts.length ? 'text only' : 'no notation' }
}

function suppressConflictingCubeShapeFallbacks(model, cases) {
  const solved = model.defaultPattern()
  const stateKeys = new Map()
  const namesByState = new Map()
  for (const entry of cases) {
    if (entry.setup === undefined) continue
    // Compare exact states, without collapsing puzzle rotations or layer shapes.
    const key = JSON.stringify(solved.applyAlg(entry.setup).patternData)
    stateKeys.set(entry.id, key)
    const names = namesByState.get(key) ?? new Set()
    names.add(entry.name)
    namesByState.set(key, names)
  }
  for (const entry of cases) {
    // A legal inverse proves solvability, not which named case it represents.
    if (entry.status === 'inverse setup' && namesByState.get(stateKeys.get(entry.id)).size > 1) {
      delete entry.setup
      entry.status = 'text only'
    }
  }
}

const catalog = []
const seenSets = new Set(legacy)
const seenCases = new Set()
for (const sourcePuzzle of read('data/index.json').puzzles) {
  const puzzle = sourcePuzzle.slug.toLowerCase()
  const model = await puzzles[puzzleIds[puzzle]].kpuzzle()
  const totals = { sets: 0, cases: 0 }
  for (const category of sourcePuzzle.categories) {
    const pages = category.pageFile ? [category] : category.subsets
    for (const entry of pages) {
      if (!entry.pageFile && entry.caseCount === 0) continue
      const id = entry.id.toLowerCase()
      if (puzzle === '3x3' && legacy.has(id)) continue
      if (seenSets.has(id) || !/^[a-z0-9]+$/.test(id)) throw new Error(`Invalid or duplicate set ID: ${id}`)
      seenSets.add(id)
      const page = read(entry.pageFile)
      if (page.pageId.toLowerCase() !== id) throw new Error(`Unexpected page ID: ${page.pageId} for ${id}`)
      const groups = new Map()
      const cases = []
      for (const subgroup of page.subgroups) {
        if (!subgroup.cases.length) continue
        const group = slug(subgroup.name) || 'all'
        // The group key is scoped to this set, as it is in the legacy lists.
        groups.set(group, { id: group, name: subgroup.name || 'All cases' })
        for (const source of subgroup.cases) {
          const base = `${id}-${slug(source.name) || 'case'}`
          let caseId = base
          for (let n = 2; seenCases.has(caseId); n++) caseId = `${base}-${n}`
          seenCases.add(caseId)
          cases.push({ id: caseId, name: source.name, group, ...verifyCase(model, source, puzzle) })
        }
      }
      if (cases.length !== entry.caseCount) throw new Error(`Case count mismatch for ${puzzle}/${id}`)
      if (id === 'sq1cs') suppressConflictingCubeShapeFallbacks(model, cases)
      const megaFamily = category.id === 'MegaminxOLL' ? 'OLL' : category.id === 'MegaminxPLL' ? 'PLL' : ''
      const name = labels[id] ?? (megaFamily ? `${megaFamily} ${entry.id.slice(category.id.length)} — ${entry.name}` : entry.name)
      const exportedCases = cases.map(({ id, name, group, algs, setup, status }) => {
        totals[status] = (totals[status] ?? 0) + 1
        return { id, name, group, algs, ...(setup !== undefined && { setup }) }
      })
      catalog.push({ id, puzzle, name, groups: [...groups.values()], cases: exportedCases })
      totals.sets++
      totals.cases += cases.length
    }
  }
  console.log(puzzle, JSON.stringify(totals))
}

// Output only the allow-listed catalog fields, formatted one case per line for review.
const output = catalog.map(({ cases, ...set }) =>
  `  { ...${JSON.stringify(set)}, cases: [\n${cases.map((entry) => `    ${JSON.stringify(entry)},`).join('\n')}\n  ] },`,
).join('\n')
const file = new URL('./catalog.generated.ts', import.meta.url)
const contents = `// Generated by generate-catalog.mjs; do not edit by hand.\nimport type { AlgCase, AlgGroup, PuzzleId } from './types'\n\ninterface CatalogSet {\n  id: string\n  puzzle: PuzzleId\n  name: string\n  groups: AlgGroup[]\n  cases: Omit<AlgCase, 'set' | 'puzzle'>[]\n}\n\nexport const CATALOG: CatalogSet[] = [\n${output}\n]\n`
writeFileSync(file, contents)
