import { cube3x3x3, puzzles } from 'cubing/puzzles'
import { casesOfSet, getCase, getPuzzle } from '@rubik/shared/data/algs'
import { expect, it } from 'vitest'
import { aufMoves, loadPracticeCases, practiceRound, preparePracticeCase } from './setups'

it.each(['f2l', 'oll', 'pll'] as const)('keeps all bundled %s cases in the right grip and solves every AUF with its hint', async (set) => {
  const cases = await loadPracticeCases(set)
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  expect(cases.map(({ entry }) => entry.id)).toEqual(casesOfSet(set).map(({ id }) => id))
  for (const item of cases) for (const [i, auf] of aufMoves.entries()) {
    const { setup, solution } = practiceRound(item, i)
    const pattern = solved.applyAlg(setup)
    expect(pattern.patternData.CENTERS.pieces, item.entry.id).toEqual(solved.patternData.CENTERS.pieces)
    expect(pattern.isIdentical(solved.applyAlg(item.setup).applyAlg(auf)), item.entry.id).toBe(true)
    expect(pattern.applyAlg(solution).experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true }), item.entry.id).toBe(true)
  }
})

it('replaces absent, malformed and wrong setups; tries another bundled variant if needed', async () => {
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  const entry = getCase('pll-aa')!
  const expected = preparePracticeCase(solved, entry)!
  for (const setup of [undefined, ')', 'U', 'R']) {
    const actual = preparePracticeCase(solved, { ...entry, setup, algs: ['R', ...entry.algs] })!
    expect(actual.setup).toBe(expected.setup)
    expect(actual.solution).toBe(expected.solution)
  }
  expect(preparePracticeCase(solved, { ...entry, algs: ['U'] })).toBeUndefined()
})

it.each(['ortegaoll-sune', 'sq1cs-left-fist-right-fist', 'advancedf2l-af2l-1'])('uses the verified setup and notation for %s without CFOP AUF', async (id) => {
  const entry = getCase(id)!
  const item = (await loadPracticeCases(entry.set)).find((item) => item.entry === entry)!
  const solved = (await puzzles[getPuzzle(entry.puzzle)!.cubingId].kpuzzle()).defaultPattern()
  const { setup, solution } = practiceRound(item, 3)
  expect(setup).toBe(entry.setup)
  expect(solution).toBe(entry.algs[0])
  expect(solved.applyAlg(setup).applyAlg(solution).isIdentical(solved)).toBe(true)
})

it('does not invent a practice setup for a text-only Square-1 case', async () => {
  const entry = getCase('sq1linparitypll-cb')!
  expect(entry.algs).not.toHaveLength(0)
  expect((await loadPracticeCases(entry.set)).some((item) => item.entry === entry)).toBe(false)
})
