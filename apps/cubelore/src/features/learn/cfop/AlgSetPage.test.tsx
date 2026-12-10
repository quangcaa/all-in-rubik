// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { casesOfSet, groupsOfSet } from '@rubik/shared/data/algs'
import type { AlgProgress, AlgSetId } from '@rubik/shared/lib/types'
import AlgSetPage from './AlgSetPage'

const progress = vi.hoisted(() => new Map<string, AlgProgress>())
vi.mock('@rubik/shared/formula/FormulaDiagram', () => ({ FormulaDiagram: ({ label }: { label: string }) => <span role="img" aria-label={label} /> }))
vi.mock('@rubik/shared/components/NavbarDropdown', () => ({ NavbarDropdown: ({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) => <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select> }))
vi.mock('../shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('../shared')>(),
  useAlgProgressMap: () => progress,
}))

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
const render = async (set: AlgSetId) => { await act(async () => root.render(<MemoryRouter><AlgSetPage initialSet={set} /></MemoryRouter>)) }
const search = () => host.querySelector<HTMLInputElement>('[aria-label="Tìm trường hợp"]')!
const enter = async (value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search(), value)
    search().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const select = async (dropdown: HTMLSelectElement, value: string) => {
  await act(async () => { dropdown.value = value; dropdown.dispatchEvent(new Event('change', { bubbles: true })) })
}
const visibleIds = () => [...host.querySelectorAll('.learn-case-card')].map((card) => card.getAttribute('href'))

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  progress.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

describe('algorithm group selection', () => {
  it('keeps navigation and filters outside the scroll area and resets it on navigation', async () => {
    await render('f2l')
    const bar = host.querySelector('.learn-workspace-bar')!
    const scrollArea = host.querySelector('.learn-workspace-scroll')!
    expect(bar.contains(search())).toBe(true)
    expect(scrollArea.contains(host.querySelector('.learn-case-card'))).toBe(true)
    expect(scrollArea.contains(bar)).toBe(false)
    scrollArea.scrollTop = 160
    const set = bar.querySelector<HTMLSelectElement>('[aria-label="Bộ công thức"]')!
    await act(async () => { set.value = 'oll'; set.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(scrollArea.scrollTop).toBe(0)
  })

  it.each(['f2l', 'oll', 'pll'] as const)('clears search and displays the selected %s group cases', async (set) => {
    const cases = casesOfSet(set)
    const groups = groupsOfSet(set)
    const targetGroup = groups[1]!
    const searchCase = cases.find((c) => c.group !== targetGroup.id)!
    await render(set)
    await enter(searchCase.name)
    expect(search().value).toBe(searchCase.name)
    expect(host.querySelector('[role="status"]')?.textContent).toContain(`“${searchCase.name}”`)
    expect(visibleIds()).toContain(`/learn/${set}/${searchCase.id}`)
    const dropdown = host.querySelector<HTMLSelectElement>('[aria-label="Nhóm công thức"]')!
    await select(dropdown, targetGroup.id)
    expect(search().value).toBe('')
    expect(dropdown.value).toBe(targetGroup.id)
    expect(host.querySelector('h2')?.textContent).toBe(targetGroup.name)
    expect(visibleIds()).toEqual(cases.filter((c) => c.group === targetGroup.id).map((c) => `/learn/${set}/${c.id}`))
    await enter(searchCase.id)
    expect(dropdown.value).toBe(targetGroup.id)
    expect(visibleIds()).toHaveLength(0)
    const clear = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Xóa bộ lọc')!
    clear.focus()
    await act(async () => clear.click())
    expect(document.activeElement).toBe(search())
    expect(search().value).toBe('')
    expect(dropdown.value).toBe('all')
    expect(visibleIds()).toEqual(groups.flatMap((group) => cases.filter((c) => c.group === group.id).map((c) => `/learn/${set}/${c.id}`)))
  })

  it('finds and displays the entire custom formula with a labeled reference diagram', async () => {
    const entry = casesOfSet('pll')[0]
    const customAlg = "B2 L' F2 B' U2 L2 B2 D2"
    progress.set(entry.id, { caseId: entry.id, chosenAlg: 0, status: 'learning', customAlg })
    await render('pll')
    await enter(customAlg.toLowerCase())
    expect(visibleIds()).toEqual([`/learn/pll/${entry.id}`])
    const card = host.querySelector('.learn-case-card')!
    expect(card.querySelector('code')?.textContent).toBe(customAlg)
    expect(card.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('không minh họa công thức riêng')
    const status = host.querySelector<HTMLSelectElement>('[aria-label="Trạng thái học"]')!
    await select(status, 'learned')
    expect(visibleIds()).toHaveLength(0)
    await select(status, 'learning')
    expect(visibleIds()).toEqual([`/learn/pll/${entry.id}`])
  })
})
