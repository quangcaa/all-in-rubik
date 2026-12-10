// @vitest-environment happy-dom
import { act, useEffect, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { casesOfSet, groupsOfSet, setsOfPuzzle, stickeringOfSet, type AlgCase } from '@rubik/shared/data/algs'
import { getFormulaMask, getFormulaPuzzle } from '@rubik/shared/formula/formulaPattern'
import type { AlgProgress } from '@rubik/shared/lib/types'
import App from '../../../App'

const progress = vi.hoisted(() => new Map<string, AlgProgress>())
const save = vi.hoisted(() => vi.fn())
vi.mock('../shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('../shared')>(),
  useAlgProgressMap: () => progress,
  saveAlgProgress: save,
}))
vi.mock('@rubik/shared/formula/FormulaPreview', () => ({ FormulaPreview: () => null }))
const diagrams = vi.hoisted(() => ({ real: false, fails: vi.fn<(setup?: string) => boolean>() }))
vi.mock('@rubik/shared/formula/FormulaDiagram', async (importOriginal) => {
  const { FormulaDiagram: RealDiagram } = await importOriginal<typeof import('@rubik/shared/formula/FormulaDiagram')>()
  type DiagramProps = ComponentProps<typeof RealDiagram>
  function DiagramFixture({ puzzle, setup, alg, stickering, lastLayer, label, onError }: DiagramProps) {
    const failed = diagrams.fails(setup)
    useEffect(() => { if (failed) onError?.() }, [failed, onError])
    return failed ? null : <div className="formula-diagram" role="img" aria-label={label}>
      <svg data-puzzle={puzzle} data-setup={setup} data-alg={alg} data-stickering={stickering} data-last-layer={lastLayer} />
    </div>
  }
  return { FormulaDiagram: (props: DiagramProps) => diagrams.real ? <RealDiagram {...props} /> : <DiagramFixture {...props} /> }
})

function Harness() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output>{location.pathname}</output><button onClick={() => navigate(-1)}>Back</button><App /></>
}

let host: HTMLDivElement
let root: Root
let api: ReturnType<typeof vi.fn<typeof fetch>>
const response = (cases: AlgCase[]) => Object.assign(new Response(), { json: async () => ({ cases }) })
const mount = async (path: string) => { await act(async () => root.render(<MemoryRouter initialEntries={['/previous', path]}><Harness /></MemoryRouter>)) }
const click = async (element: HTMLElement) => { await act(async () => element.click()) }
const button = (text: string, parent: ParentNode = host) => [...parent.querySelectorAll('button')].find((item) => item.textContent?.trim() === text)!
const cards = () => [...host.querySelectorAll<HTMLElement>('.catalog-case')]
const link = (path: string, parent: ParentNode = host) => parent.querySelector<HTMLAnchorElement>(`a[href="${path}"]`)!
const search = () => host.querySelector<HTMLInputElement>('[aria-label="Tìm trong danh mục"]')!
const enter = async (value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search(), value)
    search().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeAll(async () => { await Promise.all([import('./CatalogPage'), import('./AlgCasePage')]) })
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  api = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))
  vi.stubGlobal('fetch', api)
  progress.clear()
  save.mockReset()
  diagrams.real = false
  diagrams.fails.mockReset()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('opens the bundled F2L catalog from home while offline', async () => {
  await mount('/')
  expect(host.querySelector('output')?.textContent).toBe('/')
  expect(api).not.toHaveBeenCalled()
  await click(link('/a/3x3', host.querySelector('.sc-tiles')!))
  expect(host.querySelector('output')?.textContent).toBe('/a/3x3')
  expect(api).not.toHaveBeenCalled()
  await click(link('/a/3x3/f2l', host.querySelector('.sc-set-tiles')!))
  expect(api).toHaveBeenCalledWith('/api/v1/catalog/3x3/f2l', { signal: expect.any(AbortSignal) })
  expect(host.querySelector('output')?.textContent).toBe('/a/3x3/f2l')
  expect(host.querySelector('nav[aria-label="Điều hướng CubeLore"] a[aria-current="page"]')?.textContent).toBe('Tra công thức')
  expect(cards()).toHaveLength(casesOfSet('f2l').length)
  expect(cards()[0].querySelector('.catalog-setup code')?.textContent).toBeTruthy()
  expect(link('/t?set=f2l')?.textContent).toContain('Luyện bộ F2L')
  expect(link('/t?set=f2l&case=f2l-1', cards()[0])?.textContent).toBe('Luyện F2L 1')
  const diagram = cards()[0].querySelector('.catalog-case-thumb [role="img"]')!
  const groupDiagram = host.querySelector('.catalog-section header .catalog-group-thumb [role="img"]')!
  expect(diagram.getAttribute('aria-label')).toBe('Nhận diện F2L 1')
  expect(groupDiagram.getAttribute('aria-label')).toBe('Ca mẫu: F2L 1')
  expect(diagram.querySelector('svg')?.getAttribute('data-alg')).toBe(casesOfSet('f2l')[0].algs[0])
  expect(groupDiagram.querySelector('svg')?.outerHTML).toBe(diagram.querySelector('svg')?.outerHTML)
  expect([...host.querySelector('.catalog-layout')!.children].map((column) => column.className)).toEqual(['catalog-list', 'catalog-about'])
  expect(host.querySelector('aside h2')?.textContent).toBe('Về F2L')
})

it.each([['f2l', 'oll'], ['oll', 'pll']] as const)('switches from %s to %s using the catalog tabs while offline', async (from, to) => {
  await mount(`/a/3x3/${from}`)
  await click(link(`/a/3x3/${to}`, host.querySelector('.catalog-tabs')!))
  expect(host.querySelector('output')?.textContent).toBe(`/a/3x3/${to}`)
  expect(cards()).toHaveLength(casesOfSet(to).length)
  expect(api).toHaveBeenLastCalledWith(`/api/v1/catalog/3x3/${to}`, { signal: expect.any(AbortSignal) })
})

it('opens an uppercase API-only deep link as a dedicated case and keeps quick preview in the catalog', async () => {
  const entry: AlgCase = { id: 'oll-api', puzzle: '3x3', set: 'oll', name: 'API test case', group: 'api-group', setup: "R'", recognition: 'Dấu hiệu thử', algs: ['R', 'R2', 'U', 'U2', 'F', 'F2'] }
  api.mockResolvedValueOnce(response([entry]))
  await mount('/a/3x3/OLL/OLL-API')
  expect(cards()).toHaveLength(0)
  expect(host.querySelector('h1')?.textContent).toBe(entry.name)
  const detail = host.querySelector('.lore-case-detail')!
  expect([...detail.querySelector('.lore-case-layout')!.children].map((section) => section.className)).toEqual([
    'lore-case-player', 'lore-case-formulas', 'lore-case-notes',
  ])
  expect(detail.querySelector('.catalog-setup code')?.textContent).toBe("R'")
  expect(detail.querySelector('.lore-case-notes')?.textContent).toContain('Dấu hiệu thử')
  expect(detail.querySelectorAll('.catalog-variant')).toHaveLength(6)
  expect(detail.querySelector('.formula-track')?.textContent).toBe('R')
  const variant = detail.querySelectorAll<HTMLButtonElement>('.catalog-variant')[5]
  await click(variant)
  expect(variant.getAttribute('aria-pressed')).toBe('true')
  expect(detail.querySelector('.formula-track')?.textContent).toBe('F2')
  await click(detail.querySelector<HTMLButtonElement>('button[aria-label="Bước sau"]')!)
  expect(detail.querySelector('.formula-player-status')?.textContent).toBe('Hoàn tất 1/1')
  expect(detail.querySelector('a[href^="/learn/"]')).toBeNull()
  await click(link('/a/3x3/oll', detail))
  expect(cards()).toHaveLength(1)
  const card = cards()[0]
  expect(card.querySelectorAll('.catalog-variant')).toHaveLength(4)
  await click(button('Thêm công thức (1)', card))
  await click(card.querySelector<HTMLButtonElement>('button[aria-label="Xem biến thể 5 của API test case"]')!)
  expect(card.querySelector('.formula-track')?.textContent).toBe('F2')
  await click(button('Thu gọn', card))
  expect(card.querySelector('.formula-stage')).toBeNull()
})

it('lists only Square-1 sets and uses Square-1 breadcrumbs, related links and case navigation offline', async () => {
  await mount('/')
  await click(link('/a/sq1', host.querySelector('.sc-puzzle-families')!))
  expect([...host.querySelectorAll('.sc-set-tiles a')].map((item) => item.getAttribute('href')).sort())
    .toEqual(setsOfPuzzle('sq1').map(({ id }) => `/a/sq1/${id}`).sort())
  expect(api).not.toHaveBeenCalled()
  await click(link('/a/sq1/sq1cs'))
  expect(api).toHaveBeenCalledWith('/api/v1/catalog/sq1/sq1cs', { signal: expect.any(AbortSignal) })
  expect(host.querySelector('.catalog-about')?.textContent).toContain('Chọn một ca để xem thiết lập')
  await click(button('Bộ liên quan'))
  expect([...host.querySelectorAll('#catalog-tool-related a')].every((item) => item.getAttribute('href')?.startsWith('/a/sq1'))).toBe(true)
  await click(link('/a/sq1/sq1cs/sq1cs-kite-kite'))
  expect(link('/a/sq1', host.querySelector('.sc-breadcrumb')!)).not.toBeNull()
  expect(link('/a/sq1/sq1cs', host.querySelector('.sc-breadcrumb')!)).not.toBeNull()
  expect(host.querySelector('.formula-track')?.textContent).toBe('/')
  expect(host.querySelector('.formula-stage .formula-diagram svg')?.getAttribute('data-puzzle')).toBe('sq1')
  await click(host.querySelector<HTMLButtonElement>('button[aria-label="Bước sau"]')!)
  expect(host.querySelector('.formula-player-status')?.textContent).toBe('Hoàn tất 1/1')
  const next = host.querySelector<HTMLAnchorElement>('.lore-case-neighbors a')!
  expect(next.getAttribute('href')).toBe('/a/sq1/sq1cs/sq1cs-left-fist-right-fist')
  await click(next)
  expect(link('/a/sq1/sq1cs/sq1cs-kite-kite', host.querySelector('.lore-case-neighbors')!)).not.toBeNull()
})

it('rejects a set under a different puzzle without fetching the catalog', async () => {
  await mount('/a/sq1/oll')
  expect(host.querySelector('output')?.textContent).toBe('/a/sq1')
  expect(api).not.toHaveBeenCalled()
})

it('paginates the list and renders only explicitly verified setup previews for new sets', async () => {
  const entry: AlgCase = { id: 'verified', puzzle: 'sq1', set: 'sq1cs', name: 'Solved shape', group: 'solved', setup: '', algs: ['(1, 0) /'] }
  const print = vi.fn()
  vi.stubGlobal('print', print)
  const unverified = { ...entry, id: 'unverified', name: 'Unverified shape', setup: undefined }
  api.mockResolvedValueOnce(response([entry, unverified, ...Array.from({ length: 60 }, (_, i) => ({ ...unverified, id: `fixture-${i}` }))]))
  await mount('/a/sq1/sq1cs')
  expect(cards()).toHaveLength(60)
  expect(button('Xem nhanh', cards()[0])).toBeTruthy()
  const missing = cards()[1].querySelector('.catalog-no-thumbnail[role="img"]')!
  expect(missing.getAttribute('aria-label')).toBe('Nhận diện Unverified shape: Chưa có hình xác minh')
  expect(cards()[1].querySelector('.formula-diagram svg')).toBeNull()
  expect(button('Xem nhanh', cards()[1])).toBeUndefined()
  await click(button('Xem nhanh', cards()[0]))
  expect(cards()[0].querySelector('.catalog-movecount')?.textContent).toBe('STM 2ETM 2')
  expect(host.querySelector('.catalog-list-count')?.textContent).toContain('Trang 1/2 · trường hợp 1–60 trong 62 kết quả')
  await click(button('Trang sau'))
  expect(cards()).toHaveLength(2)
  expect(host.querySelector('.catalog-list-count')?.textContent).toContain('Trang 2/2 · trường hợp 61–62 trong 62 kết quả')
  await click(button('In trang hiện tại'))
  expect(print).toHaveBeenCalledOnce()
  expect(cards()).toHaveLength(2)
  await click(button('Trang trước'))
  await click(link('/a/sq1/sq1cs/unverified'))
  expect(host.querySelector('.formula-stage')).toBeNull()
  expect(host.querySelector('.lore-case-formulas code')?.textContent).toBe('(1, 0) /')
  await click(link('/a/sq1/sq1cs/verified'))
  expect(host.querySelector('.formula-stage')).not.toBeNull()
  expect(host.querySelector('.catalog-movecount')?.textContent).toBe('STM 2ETM 2')
  expect(host.querySelector('.catalog-setup')?.textContent).toContain('Đã giải')
})

it('labels failed SVGs as unavailable without hiding the formula', async () => {
  const entry: AlgCase = { id: 'invalid-setup', puzzle: 'sq1', set: 'sq1cs', name: 'Invalid setup', group: 'fixture', setup: 'R', algs: ['/'] }
  diagrams.fails.mockImplementation((setup) => setup === entry.setup)
  api.mockResolvedValueOnce(response([entry]))
  await mount('/a/sq1/sq1cs')
  expect(cards()[0].querySelector('.catalog-no-thumbnail')?.getAttribute('aria-label')).toBe('Nhận diện Invalid setup: Chưa có hình xác minh')
  expect(host.querySelector('.catalog-group-thumb .catalog-no-thumbnail')?.getAttribute('aria-label')).toBe('Ca mẫu: Invalid setup: Chưa có hình xác minh')
  expect(cards()[0].querySelector('.catalog-standard code')?.textContent).toBe('/')
})

it('marks cases learned or bookmarked from the list and shows STM/ETM for the active formula', async () => {
  const [first, second] = casesOfSet('pll')
  progress.set(second.id, { caseId: second.id, chosenAlg: 0, status: 'learned', bookmarked: true })
  await mount('/a/3x3/pll')
  const mark = (kind: string, card: HTMLElement) => card.querySelector<HTMLButtonElement>(`.catalog-mark[data-kind="${kind}"]`)!
  expect(mark('learned', cards()[0]).getAttribute('aria-pressed')).toBe('false')
  expect(mark('learned', cards()[1]).getAttribute('aria-pressed')).toBe('true')
  expect(mark('bookmark', cards()[1]).getAttribute('aria-pressed')).toBe('true')
  await click(mark('learned', cards()[0]))
  expect(save).toHaveBeenLastCalledWith(first.id, { status: 'learned' })
  await click(mark('bookmark', cards()[0]))
  expect(save).toHaveBeenLastCalledWith(first.id, { bookmarked: true })
  await click(mark('learned', cards()[1]))
  expect(save).toHaveBeenLastCalledWith(second.id, { status: 'unknown' })
  await click(mark('bookmark', cards()[1]))
  expect(save).toHaveBeenLastCalledWith(second.id, { bookmarked: false })
  await click(button('Xem nhanh', cards()[0]))
  const moves = first.algs[0].replace(/[()[\]]/g, ' ').split(/\s+/).filter(Boolean)
  const stm = moves.filter((move) => !/^[xyz]/.test(move)).length
  expect(cards()[0].querySelector('.catalog-movecount')?.textContent).toBe(`STM ${stm}ETM ${moves.length}`)
})

it('waits for a missing deep-linked case to settle, then offers a return to its set', async () => {
  let complete!: (value: Response) => void
  api.mockReturnValueOnce(new Promise((resolve) => { complete = resolve }))
  await mount('/a/3x3/pll/unknown')
  try {
    expect(host.querySelector('main [role="status"]')?.textContent).toBe('Đang tải ca…')
    expect(host.querySelector('main h1')).toBeNull()
  } finally {
    await act(async () => complete(response(casesOfSet('pll'))))
  }
  expect(host.querySelector('main h1')?.textContent).toBe('Không tìm thấy ca')
  expect(document.title).toBe('Không tìm thấy ca | CubeLore')
  await click(link('/a/3x3/pll', host.querySelector('main')!))
  expect(cards()).toHaveLength(casesOfSet('pll').length)
})

it('combines group, search and progress filters using the offline data after an HTTP error', async () => {
  const group = groupsOfSet('pll')[1]
  const entry = casesOfSet('pll').find((item) => item.group === group.id)!
  const customAlg = 'B2 L2 F2'
  progress.set(entry.id, { caseId: entry.id, chosenAlg: 0, status: 'learned', customAlg })
  api.mockResolvedValueOnce(new Response('', { status: 503 }))
  await mount('/a/3x3/pll')
  const chip = [...host.querySelectorAll<HTMLButtonElement>('.catalog-groups button')].find((item) => item.textContent?.includes(group.name))!
  chip.focus()
  await click(chip)
  expect(document.activeElement).toBe(chip)
  expect(chip.getAttribute('aria-pressed')).toBe('true')
  expect(cards()).toHaveLength(casesOfSet('pll').filter((item) => item.group === group.id).length)
  await click(button('Bộ lọc'))
  const select = host.querySelector<HTMLSelectElement>('#catalog-status')!
  await act(async () => { select.value = 'learned'; select.dispatchEvent(new Event('change', { bubbles: true })) })
  expect(cards()).toHaveLength(1)
  expect(host.querySelector('.catalog-total')?.textContent).toContain('Đã thuộc 1')
  search().focus()
  await enter(customAlg.toLowerCase())
  expect(document.activeElement).toBe(search())
  expect(cards()[0].querySelector('.catalog-saved code')?.textContent).toBe(customAlg)
  await enter('no-match')
  expect(cards()).toHaveLength(0)
  expect(host.querySelector('.catalog-empty')?.textContent).toContain('Không có trường hợp phù hợp')
  await click(button('Xóa bộ lọc'))
  expect(cards()).toHaveLength(casesOfSet('pll').length)
  expect(document.activeElement).toBe(search())
})

it('recolors normal and dim stickers in the PLL thumbnail and 2D player', async () => {
  const entry = casesOfSet('pll').find((item) => item.id === 'pll-ua')!
  const { loader } = getFormulaPuzzle(entry.puzzle)
  await Promise.all([loader.kpuzzle(), loader.llSVG!(), getFormulaMask(entry.stickering ?? stickeringOfSet(entry.set), entry.puzzle)])
  diagrams.real = true
  api.mockResolvedValueOnce(response([entry]))
  await mount(`/a/3x3/pll/${entry.id}`)

  const fills = (view: string) => [...host.querySelectorAll<SVGElement>(`.lore-case-detail ${view} .formula-diagram svg [style]`)].map((sticker) => sticker.style.fill)
  const views = ['.catalog-case-thumb', '.formula-stage']
  const baseFills = views.map((view) => {
    const colors = fills(view)
    expect(colors).toEqual(expect.arrayContaining(['#d6bd55', 'limegreen']))
    return colors
  })
  await click(button('Màu cross'))
  for (const [label, dimTop, normalGreen] of [
    ['Vàng', '#ddd', '#26f'],
    ['Đỏ', '#a45300', 'limegreen'],
    ['Cam', '#900', 'limegreen'],
    ['Lục', '#2352a6', 'yellow'],
    ['Lam', '#008800', 'white'],
    ['Trắng', '#d6bd55', 'limegreen'],
  ]) {
    await click(button(label))
    views.forEach((view, i) => {
      const colors = fills(view)
      expect(colors[baseFills[i].indexOf('#d6bd55')]).toBe(dimTop)
      expect(colors[baseFills[i].indexOf('limegreen')]).toBe(normalGreen)
    })
  }
})

it('prints, changes cross color across sets, and keeps links to legacy case progress', async () => {
  const print = vi.fn()
  vi.stubGlobal('print', print)
  const entry = casesOfSet('pll')[0]
  await mount('/a/3x3/f2l')
  await click(button('In trang hiện tại'))
  expect(print).toHaveBeenCalledOnce()
  await click(button('Màu cross'))
  await click(button('Lam'))
  expect(host.querySelector('.catalog-scroll')?.getAttribute('data-cross')).toBe('blue')
  await click(button('Bộ liên quan'))
  await click(link('/a/3x3/pll', host.querySelector('#catalog-tool-related')!))
  expect(host.querySelector('.catalog-scroll')?.getAttribute('data-cross')).toBe('blue')
  progress.set(entry.id, { caseId: entry.id, chosenAlg: 0, status: 'learned', customAlg: 'R2 U2' })
  await enter('R2 U2')
  await click(link(`/a/3x3/pll/${entry.id}`))
  const detail = host.querySelector('.lore-case-detail')!
  expect(detail.querySelector('.formula-stage')).not.toBeNull()
  expect(detail.querySelector('.catalog-saved code')?.textContent).toBe('R2 U2')
  await click(link('/a/3x3/pll', detail))
  expect(search().value).toBe('R2 U2')
  await click(link(`/a/3x3/pll/${entry.id}`))
  await click(link(`/learn/pll/${entry.id}`, host.querySelector('.lore-case-detail')!))
  expect(host.querySelector('h1')?.textContent).toBe(entry.name)
  expect(host.textContent).toContain('Công thức riêng')
  await click(button('Back'))
  expect(host.querySelector('.lore-case-detail h1')?.textContent).toBe(entry.name)
})
