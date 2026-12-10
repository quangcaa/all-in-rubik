// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../../../App'

vi.mock('../shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('../shared')>(),
  useAlgProgressMap: () => new Map(),
}))
vi.mock('@rubik/shared/formula/FormulaDiagram', () => ({ FormulaDiagram: () => null }))

function Harness() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  return <><output>{pathname}{search}</output><button onClick={() => navigate(-1)}>Back</button><App /></>
}

let host: HTMLDivElement
let root: Root
let fetchCatalog: ReturnType<typeof vi.fn>
const mount = async (path: string) => { await act(async () => root.render(<MemoryRouter initialEntries={[path]}><Harness /></MemoryRouter>)) }
const click = async (element: HTMLElement) => { await act(async () => element.click()) }
const url = () => host.querySelector('output')!.textContent!
const input = () => host.querySelector<HTMLInputElement>('#global-search-q')!
const results = () => [...host.querySelectorAll<HTMLAnchorElement>('.catalog-search-results a')]
const filter = (index: number) => host.querySelectorAll<HTMLSelectElement>('.catalog-selects select')[index]
const select = async (index: number, value: string) => {
  await act(async () => { filter(index).value = value; filter(index).dispatchEvent(new Event('change', { bubbles: true })) })
}
const enter = async (value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), value)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  fetchCatalog = vi.fn().mockRejectedValue(new TypeError('offline'))
  vi.stubGlobal('fetch', fetchCatalog)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await Promise.all([import('./SearchPage'), import('./CatalogPage')])
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('opens search from global navigation, then searches real sequences across all sets offline', async () => {
  await mount('/')
  await click(host.querySelector<HTMLAnchorElement>('header nav a[href="/search"]')!)
  expect(url()).toBe('/search')
  expect(document.activeElement).toBe(host.querySelector('main h1'))
  expect(host.querySelector('header nav a[aria-current="page"]')?.textContent).toBe('Tìm kiếm')
  expect(results()).toHaveLength(48)
  await select(0, '3x3')
  input().focus()
  await enter('R  U R′')
  expect(document.activeElement).toBe(input())
  for (const set of ['f2l', 'oll', 'pll']) {
    await select(1, set)
    expect(results().length).toBeGreaterThan(0)
    expect(results().every((link) => link.getAttribute('href')?.startsWith(`/a/3x3/${set}/`))).toBe(true)
  }
  expect(fetchCatalog).not.toHaveBeenCalled()
  expect(new URL(url(), 'https://example.test').searchParams.get('q')).toBe('R  U R′')
})

it('restores a copied URL with filters and navigates to the catalog case and back', async () => {
  await mount('/search?q=R+U+R%27')
  filter(1).focus()
  await select(1, 'pll')
  expect(document.activeElement).toBe(filter(1))
  const copied = url()
  const paths = results().map((link) => link.getAttribute('href'))
  expect(copied).toBe('/search?q=R+U+R%27&set=pll')
  expect(paths.length).toBeGreaterThan(0)
  expect(paths.every((path) => path?.startsWith('/a/3x3/pll/'))).toBe(true)
  await act(async () => root.render(null))
  await mount(copied)
  expect(filter(1).value).toBe('pll')
  expect(input().value).toBe("R U R'")
  expect(results().map((link) => link.getAttribute('href'))).toEqual(paths)
  const target = results().find((link) => link.getAttribute('href') === '/a/3x3/pll/pll-t')!
  await click(target)
  expect(url()).toBe('/a/3x3/pll/pll-t')
  expect(host.querySelector('main h1')?.textContent).toBe('PLL T')
  expect(host.querySelector('header nav a[aria-current="page"]')?.textContent).toBe('Tra công thức')
  expect(host.querySelector('main a[href="/learn/pll/pll-t"]')).not.toBeNull()
  await click(host.querySelector('button')!)
  expect(url()).toBe(copied)
  expect(results().map((link) => link.getAttribute('href'))).toEqual(paths)
})

it('distinguishes no results from an empty query and recovers from an empty set filter', async () => {
  await mount('/search?q=pll-t&set=oll')
  expect(results()).toHaveLength(0)
  expect(host.querySelector('main [role="status"]')?.textContent).toBe('Không tìm thấy ca phù hợp.')
  await select(1, 'pll')
  expect(results().map((link) => link.getAttribute('href'))).toEqual(['/a/3x3/pll/pll-t'])
  await enter('unmatched phrase')
  expect(results()).toHaveLength(0)
  await click(host.querySelector<HTMLButtonElement>('.catalog-empty button')!)
  expect(url()).toBe('/search')
  expect(document.activeElement).toBe(input())
  expect(results()).toHaveLength(48)
})

it('treats whitespace as no query and ignores a set that belongs to another puzzle', async () => {
  await mount('/search?q=+++&puzzle=sq1&set=pll')
  expect(filter(1).value).toBe('')
  expect(results()).toHaveLength(48)
  expect(results().every((link) => link.getAttribute('href')?.startsWith('/a/sq1/'))).toBe(true)
  expect(filter(1).querySelector('[value="pll"]')).toBeNull()
  const first = results()[0].getAttribute('href')
  await click(host.querySelectorAll<HTMLButtonElement>('.catalog-pagination button')[1])
  expect(url()).toContain('page=2')
  expect(results()[0].getAttribute('href')).not.toBe(first)
  await select(1, 'sq1cs')
  expect(url()).not.toContain('page=')
  await select(0, '2x2')
  expect(url()).not.toContain('set=')
  expect(results().every((link) => link.getAttribute('href')?.startsWith('/a/2x2/'))).toBe(true)
})

it('links directly to a non-3×3 case from live homepage search', async () => {
  await mount('/')
  const homeInput = host.querySelector<HTMLInputElement>('.sc-home-search input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(homeInput, 'sq1cs-kite-kite')
    homeInput.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const match = host.querySelector<HTMLAnchorElement>('.sc-home-results a')!
  expect(match.getAttribute('href')).toBe('/a/sq1/sq1cs/sq1cs-kite-kite')
  expect(fetchCatalog).not.toHaveBeenCalled()
})
