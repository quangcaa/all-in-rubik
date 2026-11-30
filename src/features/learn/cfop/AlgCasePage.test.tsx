// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { casesOfSet, neighbourCases } from '../../../data/algs'
import AlgCasePage from './AlgCasePage'

const mocks = vi.hoisted(() => ({ progress: new Map(), save: vi.fn(async () => {}), add: vi.fn() }))
vi.mock('../../../db/db', () => ({ db: { trainerResults: { add: mocks.add } } }))
vi.mock('../LearnNav', () => ({ LearnNav: () => null }))
vi.mock('../../../components/cube/TwistyCube', () => ({ TwistyCube: ({ alg }: { alg: string }) => <div data-testid="alg">{alg}</div> }))
vi.mock('../../../components/NavbarDropdown', () => ({ NavbarDropdown: ({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) => <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select> }))
vi.mock('../shared', () => ({ useAlgProgressMap: () => mocks.progress, saveAlgProgress: mocks.save, AlgText: ({ alg }: { alg: string }) => <span>{alg}</span>, STATUS_DOT: {}, STATUS_LABEL: { unknown: 'Unknown', learning: 'Learning', learned: 'Learned' } }))
let root: Root
let container: HTMLDivElement
const first = casesOfSet('oll')[0]!
async function render() {
  await act(async () => root.render(<MemoryRouter initialEntries={[`/learn/oll/${first.id}`]}><Routes><Route path="/learn/:set/:caseId" element={<AlgCasePage />} /></Routes></MemoryRouter>))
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
  it('updates learning progress without inventing a timed result', async () => {
    await render()
    const select = container.querySelector<HTMLSelectElement>('[aria-label="Learning progress"]')!
    await act(async () => { select.value = 'learned'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(mocks.save).toHaveBeenCalledWith(first.id, { status: 'learned' })
    expect(mocks.add).not.toHaveBeenCalled()
  })
  it('hydrates late progress without overwriting input and resets on adjacent navigation', async () => {
    await render()
    const input = container.querySelector<HTMLInputElement>('#custom-algorithm')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'R U')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    mocks.progress.set(first.id, { chosenAlg: 0, customAlg: 'F R', status: 'learning' })
    await render()
    expect(container.querySelector<HTMLInputElement>('#custom-algorithm')!.value).toBe('R U')
    const next = neighbourCases(first.id).next!
    mocks.progress.set(next.id, { chosenAlg: 0, customAlg: 'L U', status: 'learning' })
    const link = container.querySelector<HTMLAnchorElement>(`[aria-label="Next case: ${next.name}"]`)!
    await act(async () => link.click())
    expect(container.querySelector<HTMLInputElement>('#custom-algorithm')!.value).toBe('L U')
    expect(container.querySelector('[data-testid="alg"]')!.textContent).toBe('L U')
  })
})
