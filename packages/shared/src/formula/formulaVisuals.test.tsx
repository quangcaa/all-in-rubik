// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { puzzles } from 'cubing/puzzles'
import { FormulaDiagram } from './FormulaDiagram'
import { FormulaPreview } from './FormulaPreview'
import { getFormulaMask, getFormulaPreview, stickerAt } from './formulaPattern'

const previews = vi.hoisted(() => vi.fn())
vi.mock('cubing/twisty', () => ({
  TwistyPlayer: class extends HTMLElement {
    experimentalModel = { userVisibleErrorTracker: { addFreshListener() {}, removeFreshListener() {} } }
    experimentalSetFlashLevel() {}
    constructor(config: { puzzle: string }) {
      super()
      previews(config.puzzle)
    }
    static { customElements.define('test-twisty-player', this) }
  },
}))

let root: Root
let host: HTMLDivElement
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  previews.mockClear()
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function settle(predicate: () => boolean) {
  for (let i = 0; i < 100 && !predicate(); i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
}

const stickerCount = () => [...host.querySelectorAll<SVGElement>('svg rect, svg polygon, svg path')].filter((element) => element.style.fill).length

describe('puzzle-specific formula patterns', () => {
  it('uses native orbits and separates masks by puzzle', async () => {
    const mask = await getFormulaMask('full', '6x6')
    expect(mask.orbits.EDGES2.pieces).toHaveLength(24)
    expect((await getFormulaMask('full')).orbits).not.toHaveProperty('EDGES2')
    expect((await getFormulaMask('full', 'skewb')).orbits).toEqual({})
    const puzzle = await puzzles['6x6x6'].kpuzzle()
    const pattern = puzzle.defaultPattern().applyAlg('3R')
    const edge = pattern.patternData.EDGES2.orientation.findIndex((value) => value === 1)
    expect(stickerAt(pattern, 'EDGES2', edge, 0)).toEqual([pattern.patternData.EDGES2.pieces[edge], 1])
  })

  it('prepares native inverse setups without the 3×3 grip and validates notation', async () => {
    const { setup } = await getFormulaPreview({ puzzle: 'skewb', alg: 'R U' })
    expect(String(setup)).toBe("U' R'")
    await expect(getFormulaPreview({ puzzle: 'sq1', alg: '(1, 0) /' })).resolves.toHaveProperty('setup')
    await expect(getFormulaPreview({ puzzle: 'skewb', alg: 'M' })).rejects.toThrow()
    await expect(getFormulaPreview({ puzzle: '2x2', alg: '// No algorithm' })).rejects.toThrow()
    await expect(getFormulaPreview({ puzzle: '2x2', alg: ' ' })).rejects.toThrow()
    await expect(getFormulaPreview({ setup: '' })).resolves.toHaveProperty('setup')
  })
})

describe('FormulaDiagram', () => {
  it.each([
    ['2x2', 'R U', 12],
    ['4x4', 'Rw U', 96],
    ['5x5', 'Rw U', 168],
    ['6x6', '3R U', 216],
    ['megaminx', 'R++ D--', 180],
    ['sq1', '(1, 0) /', 228],
    ['pyraminx', 'R U r', 36],
    ['skewb', "R U R' U'", 48],
  ] as const)('draws the selected %s puzzle even when lastLayer is requested', async (puzzle, alg, count) => {
    await act(async () => root.render(<FormulaDiagram puzzle={puzzle} alg={alg} lastLayer label={puzzle} />))
    await settle(() => host.querySelector('svg') !== null)
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(puzzle)
    expect(stickerCount()).toBe(count)
    expect(host.querySelector('svg [id], svg use')).toBeNull()
  })

  it('clears the previous drawing for a malformed formula and skips text-only entries', async () => {
    const onError = vi.fn()
    await act(async () => root.render(<FormulaDiagram label="legacy" alg="R" />))
    await settle(() => host.querySelector('svg') !== null)
    expect(stickerCount()).toBe(72)
    await act(async () => root.render(<FormulaDiagram puzzle="sq1" label="malformed" alg="(1, 0" onError={onError} />))
    await settle(() => onError.mock.calls.length > 0)
    expect(onError).toHaveBeenCalledOnce()
    expect(host.querySelector('svg, [role="img"]')).toBeNull()
    await act(async () => root.render(<FormulaDiagram puzzle="sq1" label="empty" />))
    expect(host.children).toHaveLength(0)
  })
})

describe('FormulaPreview', () => {
  it('creates the correct player, reuses it for the same puzzle, and follows registry no3D', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ getExtension: () => null } as never)
    await act(async () => root.render(<FormulaPreview label="legacy" alg="R" />))
    await settle(() => host.querySelector('test-twisty-player') !== null)
    expect(previews.mock.calls).toEqual([['3x3x3']])
    await act(async () => root.render(<FormulaPreview puzzle="skewb" label="Skewb" alg="R U" />))
    await settle(() => previews.mock.calls.length === 2)
    const player = host.querySelector('test-twisty-player') as HTMLElement & { experimentalSetupAlg: unknown }
    expect(previews.mock.calls).toEqual([['3x3x3'], ['skewb']])
    await act(async () => root.render(<FormulaPreview puzzle="skewb" label="Skewb" alg="L U" />))
    await settle(() => String(player.experimentalSetupAlg) === "U' L'")
    expect(String(player.experimentalSetupAlg)).toBe("U' L'")
    expect(host.querySelector('test-twisty-player')).toBe(player)
    await act(async () => root.render(<FormulaPreview puzzle="sq1" label="Square-1" alg="(1, 0) /" />))
    expect(host.children).toHaveLength(0)
    await act(async () => root.render(<FormulaPreview puzzle="skewb" label="Text" alg="M" />))
    await settle(() => host.querySelector('[hidden]') !== null)
    expect(host.querySelector('test-twisty-player, [role="group"]')).toBeNull()
    expect(previews).toHaveBeenCalledTimes(2)
  })
})
