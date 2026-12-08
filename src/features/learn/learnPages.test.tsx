import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { casesOfSet } from '../../data/algs'
import NotationPage from './notation/NotationPage'
import AlgSetPage from './cfop/AlgSetPage'
import AlgCasePage from './cfop/AlgCasePage'

vi.mock('./shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('./shared')>(),
  useAlgProgressMap: () => new Map(),
}))

const render = (path: string, route: string, element: React.ReactNode) => renderToStaticMarkup(
  <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>,
)

const unavailable = /href="\/(?:trainer|learn\/(?:roadmap|methods|lesson|notation))|playback|animation speed|twisty-player|quiz/i

describe('CFOP formula-only presentation', () => {
  it.each([['f2l', 41], ['oll', 57], ['pll', 21]] as const)('renders all %s catalog cases in source order', (set, count) => {
    const markup = render(`/learn/${set}`, '/learn/:set', <AlgSetPage />)
    const hrefs = [...markup.matchAll(new RegExp(`href="/learn/${set}/([^"]+)"`, 'g'))].map((match) => match[1])
    expect(hrefs).toHaveLength(count)
    expect(hrefs).toEqual(casesOfSet(set).map((entry) => entry.id))
    expect(markup).toContain('aria-label="Search cases"')
    expect(markup).toContain('aria-label="Learning status"')
    expect(markup).not.toMatch(unavailable)
  })

  it('keeps case navigation, custom formula and status without education or 3D controls', () => {
    const first = casesOfSet('pll')[0]
    const markup = render(`/learn/pll/${first.id}`, '/learn/:set/:caseId', <AlgCasePage />)
    expect(markup).toContain('aria-label="Case navigation"')
    expect(markup).toContain('aria-label="Selected formula"')
    expect(markup).toContain('for="custom-algorithm"')
    expect(markup).toContain('aria-label="Learning progress"')
    expect(markup).not.toMatch(unavailable)
  })
})

it('retains the hidden notation module and its controls', () => {
  const markup = render('/learn/notation', '/learn/notation', <NotationPage />)
  expect(markup).toContain('aria-label="Apply U"')
  expect(markup).toContain('aria-label="Apply M2"')
  expect(markup).toContain('aria-label="Move sequence"')
  expect(markup).toContain('Grip and conventions')
  expect(markup).toContain('disabled=""')
})
