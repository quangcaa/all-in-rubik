import { beforeAll, expect, it } from 'vitest'
import { KPattern, type KPuzzle } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { BEGINNER_STEPS } from '@rubik/shared/data/beginner'
import { BEGINNER_VISUALS, LESSON_VISUALS, focusMask, milestoneSetup } from './visualLessons'

let k: KPuzzle
beforeAll(async () => { k = await cube3x3x3.kpuzzle() })
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const z = (n: number) => Array(n).fill(0) as number[]
// Independent position fixtures: UF UR UB UL DF DR DB DL FR FL BR BL;
// UFR UBR UBL UFL DFR DFL DBL DBR. No inverse/setup is used to build them.
const fixtures: Record<string, [number[], number[], number[], number[]]> = {
  'cross-front-half-turn': [[4,1,2,3,0,5,6,7,9,8,10,11], z(12), [5,1,2,4,3,0,6,7], z(8)],
  'corner-right-trigger': [[0,2,8,3,4,5,6,7,1,9,10,11], z(12), [4,2,1,3,0,5,6,7], [1,0,1,0,1,0,0,0]],
  'middle-right': [[8,3,1,0,4,5,6,7,2,9,10,11], [1,1,0,0,0,0,0,0,0,0,0,0], [0,3,1,2,4,5,6,7], [0,2,0,1,0,0,0,0]],
  'middle-left': [[9,0,3,1,4,5,6,7,8,2,10,11], [1,0,0,1,0,0,0,0,0,0,0,0], [1,2,0,3,4,5,6,7], [2,0,1,0,0,0,0,0]],
  'yellow-line': [[1,2,0,3,4,5,6,7,8,9,10,11], [1,0,1,0,0,0,0,0,0,0,0,0], [3,2,1,0,4,5,6,7], [0,0,1,2,0,0,0,0]],
  'edge-cycle-back': [[1,3,2,0,4,5,6,7,8,9,10,11], z(12), range(8), z(8)],
  'corner-cycle-ufr': [range(12), z(12), [0,2,3,1,4,5,6,7], [0,2,2,2,0,0,0,0]],
  'corner-twist-pair': [range(12), z(12), range(8), [2,1,0,0,0,0,0,0]],
  f2l: [[3,1,8,2,4,5,6,7,0,9,10,11], z(12), [4,1,0,2,3,5,6,7], [1,0,1,0,1,0,0,0]],
}
function fixture(id: string) {
  const [ep, eo, cp, co] = fixtures[id]
  return new KPattern(k, { EDGES: { pieces: ep, orientation: eo }, CORNERS: { pieces: cp, orientation: co }, CENTERS: { pieces: range(6), orientation: z(6), orientationMod: Array(6).fill(1) } })
}
// Relabel the independent fixture by the specified x2 grip; rotation changes
// identities, not the fixture's position-based precondition.
function withGrip(p: KPattern) {
  const grip = k.defaultPattern().applyAlg('x2')
  return new KPattern(k, Object.fromEntries(Object.entries(p.patternData).map(([name, orbit]) => {
    const g = grip.patternData[name]
    const modulus = name === 'EDGES' ? 2 : name === 'CORNERS' ? 3 : 4
    return [name, { ...orbit, pieces: orbit.pieces.map((v) => g.pieces[v]), orientation: orbit.orientation.map((v, i) => (v + g.orientation[orbit.pieces[i]]) % modulus) }]
  })))
}
it.each(Object.keys(BEGINNER_VISUALS))('displayed %s setup matches an independent fixture and every prefix snapshot', (id) => {
  const lesson = BEGINNER_VISUALS[id]
  const actual = k.defaultPattern().applyAlg(lesson.setup)
  expect(actual.patternData).toEqual(withGrip(fixture(id)).patternData)
  let state = actual
  for (let i = 0; i < lesson.steps.length; i++) {
    expect(k.defaultPattern().applyAlg(milestoneSetup(lesson, i)).patternData).toEqual(state.patternData)
    state = state.applyAlg(lesson.steps[i].action)
  }
  const original = BEGINNER_STEPS.flatMap((s) => s.algs).find((a) => a.id === id)!
  expect(state.patternData).toEqual(actual.applyAlg(original.alg).patternData)
  const grip = k.defaultPattern().applyAlg('x2')
  const solvedSlots = (orbit: 'EDGES' | 'CORNERS', slots: number[], orientation = true) => {
    for (const slot of slots) {
      expect(state.patternData[orbit].pieces[slot], `${id}: ${orbit} ${slot}`).toBe(grip.patternData[orbit].pieces[slot])
      if (orientation) expect(state.patternData[orbit].orientation[slot]).toBe(grip.patternData[orbit].orientation[slot])
    }
  }
  solvedSlots('EDGES', [4,5,6,7])
  if (id !== 'cross-front-half-turn') solvedSlots('CORNERS', [4,5,6,7])
  if (id.startsWith('middle-') || ['yellow-line', 'edge-cycle-back', 'corner-cycle-ufr', 'corner-twist-pair'].includes(id)) solvedSlots('EDGES', [8,9,10,11])
  if (['edge-cycle-back', 'corner-cycle-ufr', 'corner-twist-pair'].includes(id)) solvedSlots('EDGES', range(12))
  if (id === 'corner-cycle-ufr') solvedSlots('CORNERS', range(8), false)
  if (id === 'corner-twist-pair') {
    solvedSlots('CORNERS', range(8))
    const partial = actual.applyAlg(lesson.steps.slice(0, 2).map((s) => s.action).join(' '))
    expect(partial.patternData.CORNERS.orientation.slice(4)).not.toEqual(grip.patternData.CORNERS.orientation.slice(4))
  }
  expect(actual.applyAlg('U').patternData).not.toEqual(withGrip(fixture(id)).patternData)
})
it('verifies independent F2L insertion fixture, target, cross, other slots and negative grip', () => {
  const lesson = LESSON_VISUALS['cfop-f2l-pairs']
  const p = withGrip(fixture('f2l'))
  expect(k.defaultPattern().applyAlg(lesson.setup).patternData).toEqual(p.patternData)
  const result = p.applyAlg("R U R'")
  const solved = k.defaultPattern().applyAlg('x2')
  for (const [orbit, slots] of [['EDGES', [4,5,6,7,8,9,10,11]], ['CORNERS', [4,5,6,7]]] as const) {
    for (const slot of slots) {
      expect(result.patternData[orbit].pieces[slot]).toBe(solved.patternData[orbit].pieces[slot])
      expect(result.patternData[orbit].orientation[slot]).toBe(solved.patternData[orbit].orientation[slot])
    }
  }
  expect(p.applyAlg("U R U R'").patternData).not.toEqual(result.patternData)
})
it.each(Object.keys(LESSON_VISUALS))('snapshots every academy %s milestone from its initial state and prefix', (id) => {
  const lesson = LESSON_VISUALS[id]
  let state = k.defaultPattern().applyAlg(lesson.setup)
  if (['pieces', 'notation', 'inverse'].includes(id)) expect(state.patternData).toEqual(new KPattern(k, { EDGES: { pieces: range(12), orientation: z(12) }, CORNERS: { pieces: range(8), orientation: z(8) }, CENTERS: { pieces: range(6), orientation: z(6), orientationMod: Array(6).fill(1) } }).patternData)
  for (let i = 0; i < lesson.steps.length; i++) {
    expect(k.defaultPattern().applyAlg(milestoneSetup(lesson, i)).patternData).toEqual(state.patternData)
    state = state.applyAlg(lesson.steps[i].action)
  }
  if (id === 'inverse') expect(state.patternData).toEqual(k.defaultPattern().patternData)
})

it('keeps white focus identities through x2 and provides all seven academy visuals', () => {
  expect(Object.keys(LESSON_VISUALS)).toHaveLength(7)
  const grip = k.defaultPattern().applyAlg('x2')
  expect(grip.patternData.EDGES.pieces.slice(4,8).sort()).toEqual([0,1,2,3])
  const mask = focusMask({ EDGES: [0,1,2,3] })
  expect(typeof mask).toBe('object')
  if (typeof mask === 'object') {
    expect(mask?.orbits.EDGES.pieces[0]?.facelets).toEqual(['regular', 'regular'])
    expect(mask?.orbits.EDGES.pieces[4]?.facelets).toEqual(['dim', 'dim'])
  }
})
