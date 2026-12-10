import { puzzles } from 'cubing/puzzles'
import { describe, expect, it } from 'vitest'
import {
  ALG_SETS, CASES, F2L_CASES, GROUPS, OLL_CASES, PLL_CASES, PUZZLES,
  casesOfSet, getCase, getPuzzle, groupsOfSet, isAlgSetId, neighbourCases, setsOfPuzzle, stickeringOfSet,
} from './index'

const coverage = [
  ['3x3', 134, 4972, 0], ['2x2', 5, 133, 0], ['4x4', 2, 25, 0],
  ['5x5', 2, 31, 0], ['6x6', 2, 36, 0], ['sq1', 9, 361, 6],
  ['megaminx', 66, 368, 3], ['pyraminx', 2, 42, 0], ['skewb', 1, 131, 130],
] as const

describe('multi-puzzle algorithm catalog', () => {
  it('preserves the direct legacy lists, order and stickering', () => {
    expect(ALG_SETS.slice(0, 3).map(({ id, count }) => [id, count])).toEqual([['f2l', 41], ['oll', 57], ['pll', 21]])
    expect(CASES.f2l).toBe(F2L_CASES)
    expect(CASES.oll).toBe(OLL_CASES)
    expect(CASES.pll).toBe(PLL_CASES)
    expect(getCase('pll-h')).toBe(PLL_CASES[0])
    expect(neighbourCases('pll-h').next).toBe(PLL_CASES[1])
    expect(['f2l', 'oll', 'pll', 'unknown'].map(stickeringOfSet)).toEqual(['F2L', 'OLL', 'PLL', 'full'])
  })

  it('indexes unique lowercase IDs and exposes every puzzle, set and group', () => {
    const ids = ALG_SETS.flatMap(({ id }) => [id, ...casesOfSet(id).map((entry) => entry.id)])
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => id === id.toLowerCase())).toBe(true)
    expect(PUZZLES.map(({ id }) => id)).toEqual(coverage.map(([id]) => id))
    expect(getPuzzle('unknown')).toBeUndefined()
    expect(isAlgSetId('toString')).toBe(false)
    expect(groupsOfSet('toString')).toEqual([])
    expect(casesOfSet('unknown')).toEqual([])
    for (const set of ALG_SETS) {
      expect(isAlgSetId(set.id)).toBe(true)
      expect(casesOfSet(set.id)).toHaveLength(set.count)
      const groups = new Set(GROUPS[set.id].map(({ id }) => id))
      for (const entry of CASES[set.id]) {
        if (entry.puzzle !== set.puzzle || entry.set !== set.id || !groups.has(entry.group) || getCase(entry.id) !== entry) {
          throw new Error(`Invalid links for ${entry.id}`)
        }
      }
    }
  })

  it.each(coverage)('verifies generated previews for %s', async (id, setCount, caseCount, noSetup) => {
    const puzzle = getPuzzle(id)!
    const model = puzzles[puzzle.cubingId]
    expect(puzzle.llSVG).toBe(typeof model.llSVG === 'function')
    expect(puzzle.stickeringMask).toBe(typeof model.stickeringMask === 'function')
    const sets = setsOfPuzzle(id)
    expect(sets).toHaveLength(setCount)
    expect(sets.reduce((sum, set) => sum + set.count, 0)).toBe(caseCount)
    const entries = sets.filter((set) => !['f2l', 'oll', 'pll'].includes(set.id)).flatMap((set) => casesOfSet(set.id))
    expect(entries.filter((entry) => entry.setup === undefined)).toHaveLength(noSetup)
    const solved = (await model.kpuzzle()).defaultPattern()
    for (const entry of entries) {
      if (entry.setup === undefined) continue
      if (!entry.algs.length) throw new Error(`No solution for ${entry.id}`)
      const start = solved.applyAlg(entry.setup)
      for (const alg of entry.algs) {
        if (!start.applyAlg(alg).isIdentical(solved)) throw new Error(`Does not solve ${entry.id}: ${alg}`)
      }
    }
  })

  it('keeps conflicting Square-1 Cube Shape fallbacks as notation only', () => {
    for (const [fallback, source] of [
      ['3-1-2-parallel-edges', 'left-4-2-parallel-edges'],
      ['parallel-edges-3-1-2', 'parallel-edges-left-4-2'],
      ['3-2-1-parallel-edges', 'parallel-edges-right-4-2'],
      ['right-4-2-perpendicular-edges', 'perpendicular-edges-right-4-2'],
    ]) {
      const entry = getCase(`sq1cs-${fallback}`)!
      expect(entry.setup).toBeUndefined()
      expect(entry.algs).toEqual(getCase(`sq1cs-${source}`)?.algs)
      expect(getCase(`sq1cs-${source}`)?.setup).toBeTypeOf('string')
    }
  })

  it('preserves source setups even when two Square-1 Cube Shape labels share them', () => {
    const setup = '(1, -1) / (3, 0) / (2, 1) / (2, -3) /'
    for (const side of ['right', 'left']) {
      expect(getCase(`sq1cs-pair-${side}-5-1`)?.setup).toBe(setup)
    }
    expect(getCase('sq1cs-right-4-2-perpendicular-edges-2')?.setup).toBe('/ (3, 0) / (1, 2) / (2, -3) / (3, -4) /')
  })

  it('keeps unsupported notation without a synthetic setup', () => {
    expect(getCase('sarahsadvanced-1a')?.algs[0]).toContain("b'")
    expect(getCase('sarahsadvanced-1a')?.setup).toBeUndefined()
    expect(getCase('sq1linparitypll-cb')).toMatchObject({ algs: [expect.stringContaining('/ (3, 0) /')] })
    expect(getCase('sq1linparitypll-cb')?.setup).toBeUndefined()
    expect(getCase('sq1cs-square-square')?.algs).toEqual([])
  })
})
