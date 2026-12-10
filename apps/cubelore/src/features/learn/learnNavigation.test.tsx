// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../../App'
import { casesOfSet } from '@rubik/shared/data/algs'
import { BEGINNER_STEPS } from '@rubik/shared/data/beginner'

vi.mock('./shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('./shared')>(),
  useAlgProgressMap: () => new Map(),
}))
vi.mock('@rubik/shared/formula/FormulaDiagram', () => ({ FormulaDiagram: () => null }))

function Harness() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output>{location.pathname}{location.search}{location.hash}</output><button onClick={() => navigate(-1)}>Back</button><button onClick={() => navigate(1)}>Forward</button><button onClick={() => navigate('?filter=test#beginner')}>Same page</button><App /></>
}

let root: Root
let host: HTMLDivElement
const url = () => host.querySelector('output')?.textContent
const click = async (element: HTMLElement) => { await act(async () => element.click()) }
const dropdown = (label: string) => host.querySelector<HTMLButtonElement>(`[role="combobox"][aria-label="${label}"]`)
const choose = async (label: string, text: string) => {
  await act(async () => dropdown(label)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })))
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent?.trim() === text)
  expect(option).toBeDefined()
  await click(option!)
}
const history = (name: string) => click([...host.querySelectorAll('button')].find((button) => button.textContent === name)!)
const mount = async (path: string) => {
  await act(async () => root.render(<MemoryRouter initialEntries={['/previous', path]}><Harness /></MemoryRouter>))
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await Promise.all([import('./beginner/BeginnerPage'), import('./cfop/AlgSetPage'), import('./cfop/AlgCasePage')])
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it.each([
  ['/learn', '/learn/f2l'],
  ['/learn/?method=cfop&stage=oll&view=guide', '/learn/oll'],
  ['/learn?method=beginner&stage=second-layer&view=guide', '/learn/beginner#second-layer'],
  ['/learn?method=cfop&stage=cross', '/learn/beginner#white-cross'],
  ['/learn/lesson/cfop-cross/?method=roux', '/learn/beginner#white-cross'],
  ['/learn/lesson/unknown', '/learn/f2l'],
  ['/learn?dashboard=1&method=cfop&stage=oll', '/learn/f2l'],
  ['/learn?method=zz&stage=2', '/learn/f2l'],
  ['/learn/roux', '/learn/f2l'],
  ['/learn/invalid/unknown', '/learn/f2l'],
  ['/learn/oll/nonexistent', '/learn/oll'],
  [`/learn/oll/${casesOfSet('pll')[0].id}`, '/learn/oll'],
])('replaces %s with %s, including in history', async (from, to) => {
  await mount(from)
  expect(url()).toBe(to)
  expect(dropdown('Phương pháp')).not.toBeNull()
  await history('Back')
  expect(url()).toBe('/previous')
  await history('Forward')
  expect(url()).toBe(to)
})

it('scrolls to the initial roadmap fragment only after the route renders', async () => {
  const targets: HTMLElement[] = []
  const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement) { targets.push(this) })
  try {
    await import('./AcademyRoadmapPage')
    await mount('/learn/roadmap#cfop')
    expect(targets).toEqual([host.querySelector('.page-scroll #cfop')])
    expect(scroll).toHaveBeenCalledWith({ block: 'start' })
    const samePage = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Same page')!
    samePage.focus()
    await click(samePage)
    expect(url()).toBe('/learn/roadmap?filter=test#beginner')
    expect(document.activeElement).toBe(samePage)
    expect(scroll).toHaveBeenCalledOnce()
  } finally {
    scroll.mockRestore()
  }
})

it('keeps the start page at / and opens the learning roadmap through the primary action', async () => {
  await import('./AcademyRoadmapPage')
  await mount('/')
  expect(url()).toBe('/')
  expect(host.querySelector('.cubelore-brand')?.getAttribute('aria-current')).toBe('page')
  expect(host.querySelector('main h1')?.textContent).toBe('CubeLore')
  expect(host.querySelector('.sc-puzzle-families [href="/a/3x3"]')).not.toBeNull()
  const roadmap = host.querySelector<HTMLElement>('.sc-tools [href="/learn/roadmap"]')!
  roadmap.focus()
  await click(roadmap)
  expect(url()).toBe('/learn/roadmap')
  expect(host.querySelector('main h1')?.textContent).toBe('Lộ trình học giải')
  expect(document.title).toBe('Lộ trình học giải | CubeLore')
  expect(document.activeElement).toBe(host.querySelector('main h1'))
  expect(host.querySelector('header nav a[aria-current="page"]')?.textContent).toBe('Học giải')
  await history('Back')
  expect(url()).toBe('/')
  expect(document.title).toBe('CubeLore')
  expect(document.activeElement).toBe(host.querySelector('main h1'))
})

it('replaces home categories with live search results as the user types', async () => {
  await mount('/')
  const input = host.querySelector<HTMLInputElement>('.sc-home-search input')!
  expect(document.activeElement).toBe(input)
  const type = async (text: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await type('pll t')
  expect(host.querySelector('.sc-tiles')).toBeNull()
  const results = [...host.querySelectorAll<HTMLAnchorElement>('.sc-home-results a')]
  expect(results.map((a) => a.getAttribute('href'))).toContain('/a/3x3/pll/pll-t')
  expect(host.querySelector('.sc-home-count')?.textContent).toBe(`${results.length} kết quả`)
  await type('zzzz')
  expect(host.querySelector('.sc-home-count')?.textContent).toBe('Không tìm thấy ca phù hợp.')
  await type('')
  expect(host.querySelectorAll('.sc-home-family')).toHaveLength(2)
  expect(host.querySelector('.sc-tools')).not.toBeNull()
})

it.each([
  ['/learn/methods#roux', 'Nhiều con đường. Chung nền tảng.'],
  ['/learn/notation', 'Ký hiệu Rubik'],
  ['/learn/lesson/cfop-cross', ''],
])('keeps the actual learning page at %s', async (path, heading) => {
  await Promise.all([import('./AcademyMethodsPage'), import('./notation/NotationPage'), import('./AcademyLessonPage')])
  await mount(path)
  expect(url()).toBe(path)
  expect(host.querySelector('header nav a[aria-current="page"]')?.textContent).toBe('Học giải')
  if (heading) expect(host.querySelector('h1')?.textContent).toBe(heading)
})

it.each(['f2l', 'oll', 'pll'] as const)('preserves %s deep links with old query parameters and switches groups/methods', async (set) => {
  const first = casesOfSet(set)[0]
  const path = `/learn/${set}/${first.id}?method=beginner&view=guide`
  await mount(path)
  expect(url()).toBe(path)
  expect(host.querySelector('h1')?.textContent).toBe(first.name)
  expect(host.querySelector('header nav a[aria-current="page"]')?.textContent).toBe('Tra công thức')
  expect(dropdown('Phương pháp')?.textContent).toBe('CFOP')
  expect(dropdown('Bộ công thức')?.textContent).toBe(set.toUpperCase())
  await choose('Phương pháp', 'Beginner')
  expect(url()).toBe('/learn/beginner')
  expect(host.querySelector('section[id]')?.id).toBe('white-cross')
  expect(dropdown('Bước học')).not.toBeNull()
  expect(dropdown('Bộ công thức')).toBeNull()
  await history('Back')
  expect(url()).toBe(path)
  expect(host.querySelector('h1')?.textContent).toBe(first.name)
  const nextSet = set === 'oll' ? 'pll' : 'oll'
  await choose('Bộ công thức', nextSet.toUpperCase())
  expect(url()).toBe(`/learn/${nextSet}`)
  expect(host.querySelector('[aria-label="Tìm trường hợp"]')).not.toBeNull()
})

it('keeps CubeLore settings and its theme separate from the former app', async () => {
  const legacy = JSON.stringify({ state: { theme: 'light' } })
  localStorage.setItem('air-settings', legacy)
  try {
    await import('../settings/SettingsPage')
    await mount('/settings')
    const nav = host.querySelector('[aria-label="Điều hướng CubeLore"]')!
    expect([...nav.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      '/learn/roadmap', '/', '/search', '/t', '/stats', '/data', '/settings',
    ])
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe('Cài đặt')
    expect(host.querySelector('main a[href="/data"]')).not.toBeNull()
    expect(dropdown('Chủ đề')?.textContent).toBe('Theo hệ thống')
    await choose('Chủ đề', 'Tối')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('cubelore-theme')).toBe('dark')
    expect(localStorage.getItem('air-settings')).toBe(legacy)
    await act(async () => root.render(null))
    await mount('/settings')
    expect(dropdown('Chủ đề')?.textContent).toBe('Tối')
  } finally {
    localStorage.removeItem('air-settings')
    localStorage.removeItem('cubelore-theme')
    document.documentElement.classList.remove('dark')
  }
})

it('preserves Beginner query URLs and gives a valid legacy hash precedence', async () => {
  const path = '/learn/beginner/?method=cfop&stage=white-corners&view=guide#yellow-corners-orient'
  await mount(path)
  expect(url()).toBe(path)
  expect(host.querySelector('section[id]')?.id).toBe('yellow-corners-orient')
  const step = BEGINNER_STEPS[0]
  await choose('Bước học', `${step.step}. ${step.title}`)
  expect(url()).toBe(`/learn/beginner#${step.id}`)
  expect(host.querySelector('section[id]')?.id).toBe(step.id)
  await choose('Phương pháp', 'CFOP')
  expect(url()).toBe('/learn/f2l')
  expect(dropdown('Bước học')).toBeNull()
})
