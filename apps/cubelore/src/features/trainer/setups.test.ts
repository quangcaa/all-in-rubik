import { cube3x3x3 } from 'cubing/puzzles'
import { casesOfSet, getCase } from '@rubik/shared/data/algs'
import { expect, it } from 'vitest'
import { aufMoves, loadPracticeCases, practiceRound, preparePracticeCase } from './setups'

it.each(['f2l', 'oll', 'pll'] as const)('keeps all bundled %s cases in the right grip and solves every AUF with its hint', async (set) => {
  const cases = (await loadPracticeCases()).get(set)!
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
