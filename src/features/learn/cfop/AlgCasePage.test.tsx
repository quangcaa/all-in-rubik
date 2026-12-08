// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cube3x3x3 } from 'cubing/puzzles'
import { casesOfSet, neighbourCases, stickeringOfSet } from '../../../data/algs'
import { getFormulaMask, getFormulaPreview, normalizeFormula, stickerAt } from '../formulaPattern'
import type { AlgProgress } from '../../../lib/types'
import AlgCasePage from './AlgCasePage'

const mocks = vi.hoisted(() => ({ progress: new Map<string, AlgProgress>(), add: vi.fn() }))
vi.mock('../../../db/db', () => ({ db: {
  algProgress: {
    get: async (id: string) => mocks.progress.get(id),
    put: async (progress: AlgProgress) => { mocks.progress.set(progress.caseId, progress) },
  },
  transaction: async (_mode: string, _table: unknown, run: () => Promise<void>) => run(),
  trainerResults: { add: mocks.add },
} }))
vi.mock('../shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('../shared')>(),
  useAlgProgressMap: () => mocks.progress,
}))
vi.mock('../LearnNav', () => ({ LearnNav: () => null }))
vi.mock('../../../components/NavbarDropdown', () => ({ NavbarDropdown: ({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) => <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select> }))

let root: Root
let container: HTMLDivElement
const first = casesOfSet('oll').find((entry) => entry.algs.length > 1)!
const path = `/learn/oll/${first.id}`
const render = async (key = 'start', url = path) => {
  await act(async () => root.render(<MemoryRouter key={key} initialEntries={[url]}><Routes><Route path="/learn/:set/:caseId" element={<AlgCasePage />} /></Routes></MemoryRouter>))
}
const input = () => container.querySelector<HTMLInputElement>('#custom-algorithm')!
const selected = () => container.querySelector('.formula-variant[data-selected="true"] code')?.textContent
const status = () => container.querySelector<HTMLSelectElement>('[aria-label="Tiến độ học"]')!
const variants = () => [...container.querySelectorAll('.formula-variant')]
const custom = () => container.querySelector('.formula-custom-preview code')?.textContent
const choose = (index: number) => click(variants()[index].querySelector<HTMLButtonElement>(`[aria-label="Ưu tiên công thức ${index + 1}"]`)!)
const click = async (element: HTMLElement) => { await act(async () => element.click()) }
const enter = async (value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), value)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  mocks.progress.clear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('algorithm case integrity', () => {
  it('persists variant, status and custom formula independently without creating a timed result', async () => {
    await render()
    const index = first.algs.length - 1
    await choose(index)
    const learning = status()
    await act(async () => { learning.value = 'learned'; learning.dispatchEvent(new Event('change', { bubbles: true })) })
    await render('reopen-variant')
    expect(selected()).toBe(first.algs[index])
    expect(status().value).toBe('learned')
    await enter("  R U R' U'  ")
    await click(input().form!.querySelector<HTMLButtonElement>('[type="submit"]')!)
    await render('reopen-custom')
    expect(custom()).toBe("R U R' U'")
    expect(input().value).toBe("R U R' U'")
    expect(mocks.progress.get(first.id)).toMatchObject({ chosenAlg: index, status: 'learned', customAlg: "R U R' U'" })
    await enter('L U')
    await act(async () => input().dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    await choose(0)
    expect(selected()).toBe(first.algs[0])
    expect(input().value).toBe('L U')
    expect(custom()).toBe("R U R' U'")
    await render('reopen-after-selection')
    expect(input().value).toBe("R U R' U'")
    expect(mocks.progress.get(first.id)).toMatchObject({ chosenAlg: 0, status: 'learned', customAlg: "R U R' U'" })
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Bỏ công thức riêng')!)
    await render('reopen-reset')
    expect(custom()).toBeUndefined()
    expect(selected()).toBe(first.algs[0])
    expect(input().value).toBe('')
    expect(status().value).toBe('learned')
    expect(mocks.add).not.toHaveBeenCalled()
  })

  it('keeps focus when choosing a variant and returns it to the custom field after saving or clearing', async () => {
    await render()
    const prefer = variants()[1].querySelector<HTMLButtonElement>('[aria-label="Ưu tiên công thức 2"]')!
    prefer.focus()
    await click(prefer)
    expect(document.activeElement).toBe(prefer)
    expect(prefer.getAttribute('aria-disabled')).toBe('true')
    expect(selected()).toBe(first.algs[1])

    await enter('R U')
    const save = input().form!.querySelector<HTMLButtonElement>('[type="submit"]')!
    save.focus()
    await click(save)
    expect(document.activeElement).toBe(input())

    const clear = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Bỏ công thức riêng')!
    clear.focus()
    await click(clear)
    expect(document.activeElement).toBe(input())
  })

  it('falls back to the chosen variant when the stored custom formula is blank', async () => {
    mocks.progress.set(first.id, { caseId: first.id, chosenAlg: 1, status: 'learned', customAlg: '   ' })
    await render()
    expect(selected()).toBe(first.algs[1])
    expect(custom()).toBeUndefined()
    expect(input().value).toBe('')
  })

  it.each(['f2l', 'oll', 'pll'] as const)('renders every %s variant and its static recognition diagram in source order', async (set) => {
    for (const entry of casesOfSet(set)) {
      await render(entry.id, `/learn/${set}/${entry.id}`)
      await vi.waitFor(() => expect(container.querySelectorAll('.formula-variant svg[aria-hidden="true"]'), entry.id).toHaveLength(entry.algs.length))
      expect(variants().map((variant) => variant.querySelector('code')?.textContent), entry.id).toEqual(entry.algs.map((alg) => alg.trim().replace(/\s+/g, ' ')))
      expect(variants().map((variant) => variant.querySelector('[role="img"]')?.getAttribute('aria-label')), entry.id).toEqual(entry.algs.map((_, i) => `${entry.name}, cách cầm cho công thức ${i + 1}`))
      expect(container.querySelector('twisty-player, canvas, .formula-variant svg [id]')).toBeNull()
    }
  })

  it('shows different sticker layouts when PLL Ja variants use different grips', async () => {
    await render('rotated', '/learn/pll/pll-ja')
    const svg = () => variants().map((variant) => variant.querySelector('svg'))
    await vi.waitFor(() => expect(svg().every(Boolean)).toBe(true))
    // PLL dims the yellow U face; the source SVG overlays four center orientations.
    const topFace = (image: SVGSVGElement | null) => new Set([...image!.querySelectorAll<SVGRectElement>('rect')]
      .filter((sticker) => sticker.style.fill === '#d6bd55')
      .map((sticker) => `${sticker.getAttribute('x')},${sticker.getAttribute('y')}`)).size
    const sideColors = (image: SVGSVGElement | null) => [...image!.querySelectorAll<SVGPolygonElement>('polygon')].map((sticker) => sticker.style.fill)
    expect(svg().map(topFace)).toEqual([9, 9, 9])
    expect(sideColors(svg()[0])).not.toEqual(sideColors(svg()[1]))
  })

  it.each(['f2l', 'oll', 'pll'] as const)('matches the 2D color sources and masks for all %s 3D setups', async (set) => {
    const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
    const yellowUp = solved.applyAlg('x2')
    for (const entry of casesOfSet(set)) {
      const stickering = entry.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
      const mask2D = await getFormulaMask(stickering)
      for (const alg of entry.algs) {
        const { setup, mask } = await getFormulaPreview({ alg, stickering })
        const physical = solved.applyAlg(setup)
        const recognition = solved.applyAlg(normalizeFormula(solved, { alg }).recognition)
        expect(physical.patternData.CENTERS.pieces, alg).toEqual(yellowUp.patternData.CENTERS.pieces)
        for (const [orbit, { pieces, numFacelets }] of Object.entries({
          CORNERS: { pieces: 8, numFacelets: 3 }, EDGES: { pieces: 12, numFacelets: 2 }, CENTERS: { pieces: 6, numFacelets: 4 },
        })) {
          for (let piece = 0; piece < pieces; piece += 1) {
            for (let facelet = 0; facelet < numFacelets; facelet += 1) {
              const [source, side] = stickerAt(recognition, orbit, piece, facelet)
              const [nativeSource, nativeSide] = stickerAt(physical, orbit, piece, facelet)
              expect([nativeSource, nativeSide], alg).toEqual(stickerAt(yellowUp, orbit, source, side))
              expect(mask.orbits[orbit].pieces[nativeSource]?.facelets[nativeSide], alg).toEqual(mask2D.orbits[orbit].pieces[source]?.facelets[side])
            }
          }
        }
      }
    }
  })

  it('switches the only expanded preview, keeps 2D and clears the preview on navigation without WebGL', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    await render()
    const toggle = (index: number) => variants()[index].querySelector<HTMLButtonElement>('button[aria-expanded]')!
    await vi.waitFor(() => expect(container.querySelectorAll('.formula-diagram svg')).toHaveLength(first.algs.length))
    const diagrams = [...container.querySelectorAll('.formula-diagram svg')]
    expect(container.querySelector('.formula-preview')).toBeNull()
    toggle(0).focus()
    await click(toggle(0))
    expect(document.activeElement).toBe(toggle(0))
    expect(toggle(0).getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(toggle(0).getAttribute('aria-controls')!)?.textContent).toContain('Bạn vẫn có thể dùng hình 2D.')
    await click(toggle(1))
    expect(toggle(0).getAttribute('aria-expanded')).toBe('false')
    expect(toggle(1).getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelectorAll('.formula-preview')).toHaveLength(1)
    expect([...container.querySelectorAll('.formula-diagram svg')]).toEqual(diagrams)
    expect(mocks.progress.size).toBe(0)
    const next = neighbourCases(first.id).next!
    await click(container.querySelector<HTMLAnchorElement>(`[aria-label="Trường hợp sau: ${next.name}"]`)!)
    expect(container.querySelector('.formula-preview')).toBeNull()
  })

  it('hydrates late progress without overwriting input and resets on adjacent navigation', async () => {
    await render()
    await enter('R U')
    mocks.progress.set(first.id, { caseId: first.id, chosenAlg: 0, customAlg: 'F R', status: 'learning' })
    await render()
    expect(input().value).toBe('R U')
    expect(custom()).toBe('F R')
    const next = neighbourCases(first.id).next!
    mocks.progress.set(next.id, { caseId: next.id, chosenAlg: 0, customAlg: 'L U', status: 'learning' })
    await click(container.querySelector<HTMLAnchorElement>(`[aria-label="Trường hợp sau: ${next.name}"]`)!)
    expect(input().value).toBe('L U')
    expect(custom()).toBe('L U')
  })

  it.each([true, false])('copies the clicked formula and announces clipboard outcome (success: %s)', async (success) => {
    const writeText = success ? vi.fn().mockResolvedValue(undefined) : vi.fn().mockRejectedValue(new Error('Access denied'))
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ writeText } as unknown as Clipboard)
    await render()
    await click(container.querySelector<HTMLButtonElement>('[aria-label="Sao chép công thức 2"]')!)
    expect(writeText).toHaveBeenCalledWith(first.algs[1])
    expect(container.querySelector('[role="status"]')?.textContent).toBe(success ? 'Đã sao chép công thức.' : 'Không thể sao chép tự động. Bạn có thể bôi đen công thức và sao chép thủ công.')
    expect(selected()).toBe(first.algs[0])
  })
})
