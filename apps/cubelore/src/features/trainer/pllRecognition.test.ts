import { expect, it } from 'vitest'
import { cube3x3x3 } from 'cubing/puzzles'
import { casesOfSet } from '@rubik/shared/data/algs'
import { normalizeFormula, stickerAt } from '@rubik/shared/formula/formulaPattern'
import { loadRecognitionCases, sideColors } from './pllRecognition'

it('projects all 21 catalog PLLs from legal, oriented last layers without ambiguous two-side views', async () => {
  const cases = await loadRecognitionCases()
  const catalog = casesOfSet('pll')
  expect(cases).toHaveLength(21)
  expect(cases.map(({ id }) => id)).toEqual(catalog.map(({ id }) => id))
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  const svg = await cube3x3x3.llSVG()
  const fillNames: Record<string, string> = { limegreen: 'lục', red: 'đỏ', '#26f': 'lam', orange: 'cam' }
  const fill = (id: string) => fillNames[svg.match(new RegExp(`id="${id}"[^>]*fill: ([^";]+)`))![1]]
  // F, R, B, L, looking at each side from outside the cube.
  const rows = [
    ['CORNERS-l3-o1', 'EDGES-l0-o1', 'CORNERS-l0-o2'],
    ['CORNERS-l0-o1', 'EDGES-l1-o1', 'CORNERS-l1-o2'],
    ['CORNERS-l1-o1', 'EDGES-l2-o1', 'CORNERS-l2-o2'],
    ['CORNERS-l2-o1', 'EDGES-l3-o1', 'CORNERS-l3-o2'],
  ]
  const owners = new Map<string, string>()
  cases.forEach(({ id, views }, index) => {
    const pattern = solved.applyAlg(normalizeFormula(solved, { alg: catalog[index].algs[0] }).recognition)
    const expected = new Set<string>()
    for (const auf of ['', 'U', 'U2', "U'"]) {
      const adjusted = pattern.applyAlg(auf)
      const { CORNERS, EDGES, CENTERS } = adjusted.patternData
      expect(CENTERS.pieces).toEqual(solved.patternData.CENTERS.pieces)
      for (const orbit of [CORNERS, EDGES]) {
        expect(orbit.orientation.every((value) => value === 0)).toBe(true)
        expect(orbit.pieces.slice(4)).toEqual(orbit.pieces.map((_, i) => i).slice(4))
      }
      expect(adjusted.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true })).toBe(false)
      const stickers = rows.map((row) => row.map((position) => {
        const [, orbit, piece, face] = /^(\w+)-l(\d+)-o(\d+)$/.exec(position)!
        const [source, side] = stickerAt(adjusted, orbit, Number(piece), Number(face))
        return fill(`${orbit}-l${source}-o${side}`)
      }))
      stickers.forEach((row, face) => expected.add([row, stickers[(face + 1) % 4]].join('|')))
    }
    expect(new Set(views.map((view) => view.join('|')))).toEqual(expected)
    expect(views.length).toBeGreaterThan(1)
    for (const view of views) {
      expect(view.map((row) => row.length)).toEqual([3, 3])
      const colors = view.flat().map((color) => sideColors.indexOf(color))
      const signature = colors.map((color) => (color - colors[0] + 4) % 4).join('')
      expect(owners.get(signature) ?? id).toBe(id)
      owners.set(signature, id)
    }
  })
})
