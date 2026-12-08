// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { casesOfSet, groupsOfSet } from '../../../data/algs'
import AlgSetPage from './AlgSetPage'

vi.mock('../LearnNav', () => ({ LearnNav: () => null }))
vi.mock('../FormulaDiagram', () => ({ FormulaDiagram: () => null }))
vi.mock('../../../components/NavbarDropdown', () => ({ NavbarDropdown: ({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) => <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select> }))
vi.mock('../shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('../shared')>(),
  useAlgProgressMap: () => new Map(),
}))

describe('algorithm group selection', () => {
  it.each(['f2l', 'oll', 'pll'] as const)('clears search and displays the selected %s group cases', async (set) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const cases = casesOfSet(set)
    const targetGroup = groupsOfSet(set)[1]!
    const searchCase = cases.find((c) => c.group !== targetGroup.id)!
    const visibleIds = () => [...host.querySelectorAll('.learn-case-card')].map((card) => card.getAttribute('href'))
    try {
      await act(async () => root.render(<MemoryRouter><AlgSetPage initialSet={set} /></MemoryRouter>))
      const input = host.querySelector<HTMLInputElement>('[aria-label="Search cases"]')!
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, searchCase.name)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      expect(input.value).toBe(searchCase.name)
      expect(host.querySelector('h2')!.textContent).toBe(`Results for “${searchCase.name}”`)
      expect(visibleIds()).toContain(`/learn/${set}/${searchCase.id}`)
      const dropdown = host.querySelector<HTMLSelectElement>('[aria-label="Algorithm group"]')!
      await act(async () => {
        dropdown.value = targetGroup.id
        dropdown.dispatchEvent(new Event('change', { bubbles: true }))
      })
      expect(input.value).toBe('')
      expect(dropdown.value).toBe(targetGroup.id)
      expect(host.querySelector('h2')!.textContent).toBe(targetGroup.name)
      expect(visibleIds()).toEqual(cases.filter((c) => c.group === targetGroup.id).map((c) => `/learn/${set}/${c.id}`))
      expect(visibleIds()).not.toContain(`/learn/${set}/${searchCase.id}`)
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, searchCase.id)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      expect(dropdown.value).toBe(targetGroup.id)
      expect(visibleIds()).toHaveLength(0)
      await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Clear filters')!.click())
      expect(input.value).toBe('')
      expect(dropdown.value).toBe('all')
      expect(visibleIds()).toEqual(cases.map((c) => `/learn/${set}/${c.id}`))
    } finally {
      await act(async () => root.unmount())
      host.remove()
      vi.unstubAllGlobals()
    }
  })
})
