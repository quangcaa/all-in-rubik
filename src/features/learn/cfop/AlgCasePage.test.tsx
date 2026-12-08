// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { casesOfSet, neighbourCases } from '../../../data/algs'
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
const selected = () => container.querySelector('[aria-label="Selected formula"] code')?.textContent
const status = () => container.querySelector<HTMLSelectElement>('[aria-label="Learning progress"]')!
const choices = () => [...container.querySelectorAll<HTMLButtonElement>('.learn-alg-choice')]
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
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals() })

describe('algorithm case integrity', () => {
  it('persists variant, status and custom formula when the deep link is reopened, without creating a timed result', async () => {
    await render()
    const index = first.algs.length - 1
    await click(choices()[index])
    const learning = status()
    await act(async () => { learning.value = 'learned'; learning.dispatchEvent(new Event('change', { bubbles: true })) })
    await render('reopen-variant')
    expect(selected()).toBe(first.algs[index])
    expect(choices()[index].getAttribute('aria-pressed')).toBe('true')
    expect(status().value).toBe('learned')
    await enter('  R U R\' U\'  ')
    await act(async () => input().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    await render('reopen-custom')
    expect(selected()).toBe("R U R' U'")
    expect(input().value).toBe("R U R' U'")
    expect(mocks.progress.get(first.id)).toMatchObject({ chosenAlg: index, status: 'learned', customAlg: "R U R' U'" })
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Reset to default')!)
    await render('reopen-reset')
    expect(selected()).toBe(first.algs[index])
    expect(input().value).toBe('')
    expect(status().value).toBe('learned')
    await enter('L U')
    await act(async () => input().dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    await render('reopen-blur-save')
    expect(selected()).toBe('L U')
    expect(mocks.add).not.toHaveBeenCalled()
  })

  it('falls back to the chosen variant when the stored custom formula is blank', async () => {
    mocks.progress.set(first.id, { caseId: first.id, chosenAlg: 1, status: 'learned', customAlg: '   ' })
    await render()
    expect(selected()).toBe(first.algs[1])
    expect(choices()[1].getAttribute('aria-pressed')).toBe('true')
    expect(input().value).toBe('')
  })

  it.each(['f2l', 'oll', 'pll'] as const)('renders every %s variant in source order', async (set) => {
    for (const entry of casesOfSet(set)) {
      await render(entry.id, `/learn/${set}/${entry.id}`)
      expect(choices().map((choice) => choice.querySelector('code')?.textContent), entry.id).toEqual(entry.algs.map((alg) => alg.trim().replace(/\s+/g, ' ')))
    }
  })

  it('hydrates late progress without overwriting input and resets on adjacent navigation', async () => {
    await render()
    await enter('R U')
    mocks.progress.set(first.id, { caseId: first.id, chosenAlg: 0, customAlg: 'F R', status: 'learning' })
    await render()
    expect(input().value).toBe('R U')
    const next = neighbourCases(first.id).next!
    mocks.progress.set(next.id, { caseId: next.id, chosenAlg: 0, customAlg: 'L U', status: 'learning' })
    await click(container.querySelector<HTMLAnchorElement>(`[aria-label="Next case: ${next.name}"]`)!)
    expect(input().value).toBe('L U')
    expect(selected()).toBe('L U')
  })

  it.each(['f2l', 'oll', 'pll'] as const)('renders static SVG recognition for %s', async (set) => {
    const entry = casesOfSet(set).find((item) => item.setup)!
    await render(entry.id, `/learn/${set}/${entry.id}`)
    await vi.waitFor(() => {
      const diagram = container.querySelector('[aria-label="Selected formula"] [role="img"]')
      expect(diagram?.getAttribute('aria-label')).toBe(`Recognition: ${entry.name}`)
      expect(diagram?.querySelector('svg')).not.toBeNull()
    })
    expect(container.querySelector('twisty-player, canvas')).toBeNull()
  })
})
