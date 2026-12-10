import { beforeAll, describe, expect, it } from 'vitest'
import { KPattern, type KPuzzle } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { BEGINNER_DEMO_GRIP, BEGINNER_STEPS } from './beginner'

let k: KPuzzle
beforeAll(async () => { k = await cube3x3x3.kpuzzle() })
const cases = BEGINNER_STEPS.flatMap((s) => s.algs)
const alg = (id: string) => cases.find((a) => a.id === id)!
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const zeros = (n: number) => Array(n).fill(0) as number[]

// Positions: edges UF UR UB UL DF DR DB DL FR FL BR BL;
// corners UFR UBR UBL UFL DFR DFL DBL DBR. These are specified piece states,
// not produced by applying the candidate's inverse or its demo setup.
function fixture(ep = range(12), eo = zeros(12), cp = range(8), co = zeros(8)) {
  return new KPattern(k, {
    EDGES: { pieces: ep, orientation: eo },
    CORNERS: { pieces: cp, orientation: co },
    CENTERS: { pieces: range(6), orientation: zeros(6), orientationMod: Array(6).fill(1) },
  })
}
function expectSlots(p: KPattern, orbit: 'EDGES' | 'CORNERS', slots: number[]) {
  for (const i of slots) {
    expect(p.patternData[orbit].pieces[i], `${orbit} piece ${i}`).toBe(i)
    expect(p.patternData[orbit].orientation[i], `${orbit} orientation ${i}`).toBe(0)
  }
}
function expectUnchanged(before: KPattern, after: KPattern, orbit: 'EDGES' | 'CORNERS', slots: number[]) {
  for (const i of slots) {
    expect(after.patternData[orbit].pieces[i]).toBe(before.patternData[orbit].pieces[i])
    expect(after.patternData[orbit].orientation[i]).toBe(before.patternData[orbit].orientation[i])
  }
}
function f2l(p: KPattern) {
  return [4, 5, 6, 7, 8, 9, 10, 11].every((i) => p.patternData.EDGES.pieces[i] === i && p.patternData.EDGES.orientation[i] === 0)
    && [4, 5, 6, 7].every((i) => p.patternData.CORNERS.pieces[i] === i && p.patternData.CORNERS.orientation[i] === 0)
}
function horizontalLine(p: KPattern) {
  const e = p.patternData.EDGES
  return f2l(p) && [0, 1, 2, 3].every((i) => e.pieces[i] < 4)
    && e.orientation.slice(0, 4).join() === '1,0,1,0'
}
function fixedUfr(p: KPattern) {
  return f2l(p) && p.patternData.EDGES.pieces.every((v, i) => v === i)
    && p.patternData.EDGES.orientation.every((v) => v === 0)
    && p.patternData.CORNERS.pieces[0] === 0
}

describe('Beginner scoped independent fixtures', () => {
  it('keeps seven stable anchors, sequential displayed order and stable case contracts', () => {
    expect(BEGINNER_STEPS.map((s) => s.id).sort()).toEqual(['white-cross', 'white-corners', 'second-layer', 'yellow-cross', 'yellow-corners-orient', 'yellow-corners-permute', 'yellow-edges-permute'].sort())
    expect(BEGINNER_STEPS.map((s) => s.step)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(BEGINNER_STEPS[6].id).toBe('yellow-corners-orient')
    expect(new Set(cases.map((a) => a.id)).size).toBe(cases.length)
    for (const a of cases) {
      for (const text of [a.id, a.grip, a.precondition, a.target, a.preservation, a.stop, a.demo.note]) expect(text.length).toBeGreaterThan(0)
      expect(a.demo.setupAnchor).toBe('start')
    }
  })

  it('places the white daisy edge without disturbing the other three cross edges', () => {
    // A legal half-front-turn state; cross preservation, not its disturbed corners, is the contract.
    const p = fixture([4, 1, 2, 3, 0, 5, 6, 7, 9, 8, 10, 11], zeros(12), [5, 1, 2, 4, 3, 0, 6, 7])
    expect(p.patternData.EDGES.pieces[0]).toBe(4)
    const result = p.applyAlg(alg('cross-front-half-turn').alg)
    expectSlots(result, 'EDGES', [4, 5, 6, 7])
    expectUnchanged(p, result, 'EDGES', [5, 6, 7])
    // Wrong front alignment does not satisfy the target.
    expect(p.applyAlg('U').applyAlg(alg('cross-front-half-turn').alg).patternData.EDGES.pieces[4]).not.toBe(4)
  })

  it('inserts the UFR white corner and preserves cross plus the other D corners', () => {
    const p = fixture([0, 2, 8, 3, 4, 5, 6, 7, 1, 9, 10, 11], zeros(12), [4, 2, 1, 3, 0, 5, 6, 7], [1, 0, 1, 0, 1, 0, 0, 0])
    const result = p.applyAlg(alg('corner-right-trigger').alg)
    expectSlots(result, 'CORNERS', [4, 5, 6, 7])
    expectUnchanged(p, result, 'EDGES', [4, 5, 6, 7])
    expectUnchanged(p, result, 'CORNERS', [5, 6, 7])
    expect(p.applyAlg('U').applyAlg(alg('corner-right-trigger').alg).patternData.CORNERS.pieces[4]).not.toBe(4)
  })

  it.each([
    ['middle-right', [8, 3, 1, 0, 4, 5, 6, 7, 2, 9, 10, 11], [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 3, 1, 2, 4, 5, 6, 7], [0, 2, 0, 1, 0, 0, 0, 0], 8],
    ['middle-left', [9, 0, 3, 1, 4, 5, 6, 7, 8, 2, 10, 11], [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], [1, 2, 0, 3, 4, 5, 6, 7], [2, 0, 1, 0, 0, 0, 0, 0], 9],
  ] as const)('inserts %s and preserves first layer / other middle slots', (id, ep, eo, cp, co, slot) => {
    const p = fixture([...ep], [...eo], [...cp], [...co])
    expect(p.patternData.EDGES.pieces[0]).toBe(slot)
    const result = p.applyAlg(alg(id).alg)
    expectSlots(result, 'EDGES', [slot])
    expect(f2l(result)).toBe(true)
    expectUnchanged(p, result, 'CORNERS', [4, 5, 6, 7])
    expectUnchanged(p, result, 'EDGES', range(12).filter((i) => i >= 4 && i !== slot))
    expect(f2l(p.applyAlg('U').applyAlg(alg(id).alg))).toBe(false)
  })

  it('recognizes horizontal vs vertical line; solves edge orientation and preserves F2L', () => {
    // UF/UB flipped, UR/UL oriented; even edge/corner permutations, valid twist sum.
    const p = fixture([1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11], [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], [3, 2, 1, 0, 4, 5, 6, 7], [0, 0, 1, 2, 0, 0, 0, 0])
    expect(horizontalLine(p)).toBe(true)
    expect(horizontalLine(p.applyAlg('U'))).toBe(false)
    expect(horizontalLine(p.applyAlg('R'))).toBe(false)
    const result = p.applyAlg(alg('yellow-line').alg)
    expect(result.patternData.EDGES.orientation.slice(0, 4)).toEqual([0, 0, 0, 0])
    expect(f2l(result)).toBe(true)
    expectUnchanged(p, result, 'EDGES', range(12).slice(4))
    expectUnchanged(p, result, 'CORNERS', [4, 5, 6, 7])
    expect(p.applyAlg('U').applyAlg(alg('yellow-line').alg).patternData.EDGES.orientation.slice(0, 4)).not.toEqual([0, 0, 0, 0])
  })

  it('cycles edges with UB fixed, preserving even unsolved corner orientations', () => {
    const cycle = fixture().applyAlg(alg('edge-cycle-back').alg).patternData.EDGES.pieces
    // Track each source to its destination: UF -> UR -> UL -> UF.
    expect([cycle.indexOf(0), cycle.indexOf(1), cycle.indexOf(3)]).toEqual([1, 3, 0])
    expect(alg('edge-cycle-back').target).toContain('UF → UR, UR → UL, UL → UF')
    const p = fixture([1, 3, 2, 0, 4, 5, 6, 7, 8, 9, 10, 11], zeros(12), range(8), [1, 2, 0, 0, 0, 0, 0, 0])
    const result = p.applyAlg(alg('edge-cycle-back').alg)
    expectSlots(result, 'EDGES', range(12))
    expectUnchanged(p, result, 'CORNERS', range(8))
    expect(f2l(result)).toBe(true)
    expect(p.applyAlg('U').applyAlg(alg('edge-cycle-back').alg).patternData.EDGES.pieces).not.toEqual(range(12))
  })

  it('recognizes the fixed UFR corner, not UBR; permutation intentionally twists corners', () => {
    const cycle = fixture().applyAlg(alg('corner-cycle-ufr').alg).patternData.CORNERS.pieces
    expect([cycle.indexOf(3), cycle.indexOf(1), cycle.indexOf(2)]).toEqual([1, 2, 3])
    expect(alg('corner-cycle-ufr').target).toContain('UFL → UBR → UBL → UFL')
    const p = fixture(range(12), zeros(12), [0, 2, 3, 1, 4, 5, 6, 7])
    expect(fixedUfr(p)).toBe(true)
    const wrongGrip = fixture(range(12), zeros(12), [2, 1, 3, 0, 4, 5, 6, 7])
    expect(fixedUfr(wrongGrip)).toBe(false)
    const result = p.applyAlg(alg('corner-cycle-ufr').alg)
    expect(result.patternData.CORNERS.pieces).toEqual(range(8))
    expect(result.patternData.CORNERS.orientation.slice(0, 4)).toEqual([0, 1, 1, 1])
    expectUnchanged(p, result, 'EDGES', range(12))
    expectUnchanged(p, result, 'CORNERS', [0, 4, 5, 6, 7])
    expect(wrongGrip.applyAlg(alg('corner-cycle-ufr').alg).patternData.CORNERS.pieces).not.toEqual(range(8))
  })

  it('solves a specified opposite-twist pair; preserves only at the full sequence boundary', () => {
    const p = fixture(range(12), zeros(12), range(8), [2, 1, 0, 0, 0, 0, 0, 0])
    const result = p.applyAlg(alg('corner-twist-pair').alg)
    expectSlots(result, 'EDGES', range(12))
    expectSlots(result, 'CORNERS', range(8))
    expect(f2l(p.applyAlg("(R' D' R D)4"))).toBe(false)
    const opposite = fixture(range(12), zeros(12), range(8), [1, 2, 0, 0, 0, 0, 0, 0])
    expect(opposite.applyAlg(alg('corner-twist-pair').alg).patternData.CORNERS.orientation).not.toEqual(zeros(8))
  })

  it('places all 12 even U-corner permutations without moving solved edges', () => {
    const permutations = (xs: number[]): number[][] => xs.length === 0 ? [[]] : xs.flatMap((v) => permutations(xs.filter((x) => x !== v)).map((rest) => [v, ...rest]))
    for (const corners of permutations([0, 1, 2, 3])) {
      if (corners.reduce((sum, v, i) => sum + corners.slice(i + 1).filter((x) => x < v).length, 0) % 2) continue
      let p = fixture(range(12), zeros(12), [...corners, 4, 5, 6, 7])
      for (let round = 0; round < 3; round++) {
        const correct = [0, 1, 2, 3].filter((i) => p.patternData.CORNERS.pieces[i] === i)
        if (correct.length === 4) break
        const turns = correct.length === 1 ? correct[0] : 0
        const setup = turns ? `U${turns}` : ''
        const undo = turns ? `U${turns}'` : ''
        p = p.applyAlg(`${setup} ${alg('corner-cycle-ufr').alg} ${undo}`)
      }
      expect(p.patternData.CORNERS.pieces, `corner permutation ${corners}`).toEqual(range(8))
      expectSlots(p, 'EDGES', range(12))
      expect(f2l(p)).toBe(true)
    }
  })

  it('inserts all three UFR white-sticker orientations within five complete triggers', () => {
    for (let twist = 0; twist < 3; twist++) {
      // Swap UFR/DFR and two U edges for legal permutation parity; compensate twist at UBR.
      let p = fixture([1, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], zeros(12), [4, 1, 2, 3, 0, 5, 6, 7], [twist, (3 - twist) % 3, 0, 0, 0, 0, 0, 0])
      let solved = false
      for (let count = 0; count < 5; count++) {
        p = p.applyAlg(alg('corner-right-trigger').alg)
        expectSlots(p, 'EDGES', [4, 5, 6, 7])
        expectSlots(p, 'CORNERS', [5, 6, 7])
        if (p.patternData.CORNERS.pieces[4] === 4 && p.patternData.CORNERS.orientation[4] === 0) { solved = true; break }
      }
      expect(solved, `white-corner twist ${twist}`).toBe(true)
    }
  })

  it('finishes all 27 legal in-place U-corner twist assignments with the stated fixed-grip procedure', () => {
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) {
      let p = fixture(range(12), zeros(12), range(8), [a, b, c, (6 - (a + b + c) % 3) % 3, 0, 0, 0, 0])
      for (let corner = 0; corner < 4; corner++) {
        let repeats = 0
        while ((p.patternData.CORNERS.pieces[0] >= 4 || p.patternData.CORNERS.orientation[0] !== 0) && repeats < 6) {
          p = p.applyAlg("R' D' R D")
          repeats++
        }
        expect([0, 2, 4]).toContain(repeats)
        expect(p.patternData.CORNERS.orientation[0]).toBe(0)
        p = p.applyAlg('U')
      }
      expectSlots(p, 'EDGES', range(12))
      expectSlots(p, 'CORNERS', range(8))
    }
  })

  it('finishes every U-edge permutation using four-alignment recognition, then a fixed-edge cycle', () => {
    const permutations = (xs: number[]): number[][] => xs.length === 0 ? [[]] : xs.flatMap((v) => permutations(xs.filter((x) => x !== v)).map((rest) => [v, ...rest]))
    for (const edges of permutations([0, 1, 2, 3])) {
      const parity = edges.reduce((sum, v, i) => sum + edges.slice(i + 1).filter((x) => x < v).length, 0) % 2
      // Match edge parity with a corner swap; orientation is already solved.
      let p = fixture([...edges, ...range(12).slice(4)], zeros(12), parity ? [1, 0, 2, 3, 4, 5, 6, 7] : range(8))
      let solved = false
      for (let round = 0; round < 4 && !solved; round++) {
        let matches: number[] = []
        for (let alignment = 0; alignment < 4; alignment++) {
          matches = [0, 1, 2, 3].filter((i) => p.patternData.EDGES.pieces[i] === i)
          if (matches.length === 1 || matches.length === 4) break
          p = p.applyAlg('U')
        }
        if (matches.length === 4) { solved = true; break }
        if (matches.length === 1) {
          // Conjugate the cycle to keep the recognized position. This is the
          // piece-relative equivalent of changing F with a whole-cube y grip.
          const turns = (matches[0] - 2 + 4) % 4
          const setup = turns ? `U${turns}` : ''
          const undo = turns ? `U${turns}'` : ''
          for (let count = 0; count < 2; count++) {
            p = p.applyAlg(`${setup} ${alg('edge-cycle-back').alg} ${undo}`)
            if (p.patternData.EDGES.pieces.every((v, i) => v === i)) break
          }
        } else p = p.applyAlg(alg('edge-cycle-back').alg)
        solved = p.patternData.EDGES.pieces.every((v, i) => v === i)
      }
      expect(solved, `edge permutation ${edges}`).toBe(true)
      expect(f2l(p)).toBe(true)
      expect(p.patternData.EDGES.orientation).toEqual(zeros(12))
    }
  })

  it('handles all eight even U-edge orientation shapes with the stated L/line grips', () => {
    for (let mask = 0; mask < 16; mask++) {
      const bits = range(4).map((i) => (mask >> i) & 1)
      if (bits.reduce((sum, v) => sum + v, 0) % 2) continue
      let p = fixture(range(12), [...bits, ...zeros(8)])
      let done = false
      for (let attempt = 0; attempt < 4; attempt++) {
        const oriented = [0, 1, 2, 3].filter((i) => p.patternData.EDGES.orientation[i] === 0)
        if (oriented.length === 4) { done = true; break }
        if (oriented.length === 2) {
          for (let turn = 0; turn < 4; turn++) {
            const o = p.patternData.EDGES.orientation
            if ((o[1] === 0 && o[3] === 0) || (o[2] === 0 && o[3] === 0)) break
            p = p.applyAlg('U')
          }
        }
        p = p.applyAlg(alg('yellow-line').alg)
      }
      expect(done, `orientation mask ${mask}`).toBe(true)
      expect(f2l(p)).toBe(true)
    }
  })

  it('sets a real white-D/yellow-U grip and each demo meets its target at the end', () => {
    const grip = k.defaultPattern().applyAlg(BEGINNER_DEMO_GRIP)
    // cubing colors: default center 0 is white, 5 is yellow.
    expect(grip.patternData.CENTERS.pieces[0]).toBe(5)
    expect(grip.patternData.CENTERS.pieces[5]).toBe(0)
    for (const a of cases) {
      const start = grip.applyAlg(a.demo.setupAlg)
      expect(start.isIdentical(grip), a.id).toBe(false)
      expect(start.applyAlg(a.alg).isIdentical(grip), a.id).toBe(true)
    }
  })
})
