// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { casesOfSet, PUZZLES, setsOfPuzzle } from '@rubik/shared/data/algs'
import type { AlgProgress } from '@rubik/shared/lib/types'
import App from '../../../App'

const progress = vi.hoisted(() => new Map<string, AlgProgress>())
vi.mock('../shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('../shared')>(),
  useAlgProgressMap: () => progress,
}))
vi.mock('@rubik/shared/formula/FormulaDiagram', () => ({
  FormulaDiagram: ({ puzzle, setup, lastLayer, label }: { puzzle?: string; setup?: string; lastLayer?: boolean; label: string }) =>
    puzzle === 'megaminx' && setup === '' && lastLayer ? <svg aria-label={label}><path d="M0 0L1 0L1 1Z" /></svg> : null,
}))
vi.mock('@rubik/shared/formula/FormulaPreview', () => ({ FormulaPreview: () => null }))

function Harness() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  return <><output>{pathname}{hash}</output><button onClick={() => navigate(-1)}>Back</button><App /></>
}

let host: HTMLDivElement
let root: Root
const mount = (path = '/') => act(async () => root.render(<MemoryRouter initialEntries={[path]}><Harness /></MemoryRouter>))
const url = () => host.querySelector('output')?.textContent
const link = (path: string, parent: ParentNode = host) => parent.querySelector<HTMLAnchorElement>(`a[href="${path}"]`)!
const click = (element: HTMLElement) => act(async () => element.click())
const back = () => click(host.querySelector('button')!)

beforeAll(async () => { await import('./CatalogPage') })
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  progress.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('uses nine distinguishable puzzle drawings in two home families', async () => {
  await mount()
  const families = [...host.querySelectorAll('.sc-home-family')]
  expect(families.map((family) => family.querySelectorAll('[data-puzzle-art]').length)).toEqual([5, 4])
  const drawings = [...host.querySelectorAll('.sc-home [data-puzzle-art] svg')]
  expect(drawings).toHaveLength(9)
  expect(new Set(drawings.map((drawing) => drawing.innerHTML)).size).toBe(9)
  expect(host.querySelector('[data-puzzle-art="megaminx"] svg')?.getAttribute('aria-label')).toBe('Megaminx đã giải')
  expect(host.querySelector('.sc-puzzle-families .lucide')).toBeNull()
  for (const { id } of PUZZLES.filter(({ id }) => /^\d/.test(id))) {
    expect(host.querySelectorAll(`[data-puzzle-art="${id}"] polygon`)).toHaveLength(3 * Number(id[0]) ** 2)
  }
})

it.each(PUZZLES)('opens $label from home, visits one existing set and returns', async ({ id, label }) => {
  await mount()
  const puzzlePath = `/a/${id}`
  await click(link(puzzlePath, host.querySelector('.sc-puzzle-families')!))
  expect(url()).toBe(puzzlePath)
  expect(document.activeElement?.textContent).toBe(label)
  expect(host.querySelector('main [aria-label="Vị trí"] [aria-current="page"]')?.textContent).toBe(label)
  const tile = host.querySelector<HTMLAnchorElement>('.sc-set-tile')!
  const setHref = tile.getAttribute('href')!
  const set = setsOfPuzzle(id).find((item) => setHref === `${puzzlePath}/${item.id}`)!
  expect(tile.querySelector('.sc-count')?.textContent).toBe(`0/${set.count}`)
  await click(tile)
  expect(host.querySelector('main .catalog-heading h1')?.textContent).toBe(set.shortName)
  expect(url()).toBe(setHref)
  await back()
  expect(url()).toBe(puzzlePath)
  expect(document.activeElement?.textContent).toBe(label)
  await back()
  expect(url()).toBe('/')
  expect(document.activeElement?.textContent).toBe('CubeLore')
})

it.each([
  ['3x3', '1lll', '1lll01'], ['3x3', 'ollcp', 'ollcp1'], ['3x3', 'vls', 'vlsne'], ['3x3', 'zbll', 'zbllu'],
  ['megaminx', 'oll', 'megaminxoll1'], ['megaminx', 'pll', 'megaminxplla'],
] as const)('shows only the selected split family at /a/%s#%s', async (id, group, set) => {
  const puzzlePath = `/a/${id}`
  const path = `${puzzlePath}#${group}`
  await mount(puzzlePath)
  expect(host.querySelectorAll('.sc-directory details[open]')).toHaveLength(0)
  expect(host.querySelector(`.sc-set-tile[href="${puzzlePath}/${set}"]`)).toBeNull()
  const nav = host.querySelector('[aria-label="Nhóm công thức"]')!
  await click(link(path, nav))
  expect(url()).toBe(path)
  expect(document.activeElement?.id).toBe(`sc-group-${group}`)
  expect(host.querySelectorAll('.sc-directory details[open]')).toHaveLength(1)
  expect(host.querySelector(`#sc-group-${group} + details [href="${puzzlePath}/${set}"]`)).not.toBeNull()
  expect(host.querySelector('#sc-group-other')).toBeNull()
})

it('covers every published set once and counts only learned cases', async () => {
  progress.set(casesOfSet('f2l')[0].id, { status: 'learned' } as AlgProgress)
  progress.set(casesOfSet('f2l')[1].id, { status: 'learning' } as AlgProgress)
  await mount('/a/3x3')
  expect(link('/a/3x3/f2l').querySelector('.sc-count')?.textContent).toBe(`1/${casesOfSet('f2l').length}`)
  for (const details of host.querySelectorAll('details')) {
    await act(async () => {
      details.open = true
      details.dispatchEvent(new Event('toggle'))
    })
  }
  const urls = [...host.querySelectorAll<HTMLAnchorElement>('.sc-set-tile')].map((tile) => tile.getAttribute('href'))
  expect(urls.sort()).toEqual(setsOfPuzzle('3x3').map(({ id }) => `/a/3x3/${id}`).sort())
})

it('opens a group directly and closes the navigation menu on Escape', async () => {
  await mount('/a/3x3#1lll')
  expect(host.querySelector('#sc-group-1lll + details[open] [href="/a/3x3/1lll01"]')).not.toBeNull()
  expect(document.activeElement?.id).toBe('sc-group-1lll')
  const button = host.querySelector<HTMLButtonElement>('.cubelore-menu-toggle')!
  await click(button)
  expect(button.getAttribute('aria-expanded')).toBe('true')
  const navigationLink = link('/learn/roadmap', host.querySelector('.cubelore-header nav')!)
  await act(async () => navigationLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(button)
})
