// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../../App'
import { casesOfSet } from '../../data/algs'
import { BEGINNER_STEPS } from '../../data/beginner'

vi.mock('./shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('./shared')>(),
  useAlgProgressMap: () => new Map(),
}))
vi.mock('./FormulaDiagram', () => ({ FormulaDiagram: () => null }))

function Harness() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output>{location.pathname}{location.search}{location.hash}</output><button onClick={() => navigate(-1)}>Back</button><button onClick={() => navigate(1)}>Forward</button><App /></>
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
  ['/learn/lesson/cfop-f2l-pairs', '/learn/f2l'],
  ['/learn/lesson/cfop-f2l-intuitive', '/learn/f2l'],
  ['/learn/lesson/pieces', '/learn/f2l'],
  ['/learn/notation', '/learn/f2l'],
  ['/learn/roadmap', '/learn/f2l'],
  ['/learn/methods#roux', '/learn/f2l'],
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

it.each(['f2l', 'oll', 'pll'] as const)('preserves %s deep links with old query parameters and switches groups/methods', async (set) => {
  const first = casesOfSet(set)[0]
  const path = `/learn/${set}/${first.id}?method=beginner&view=guide`
  await mount(path)
  expect(url()).toBe(path)
  expect(host.querySelector('h1')?.textContent).toBe(first.name)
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
