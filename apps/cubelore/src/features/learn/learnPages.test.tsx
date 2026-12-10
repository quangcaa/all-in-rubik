import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { casesOfSet, groupsOfSet } from '@rubik/shared/data/algs'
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
  it.each([['f2l', 41], ['oll', 57], ['pll', 21]] as const)('renders all %s catalog cases in group order', (set, count) => {
    const markup = render(`/learn/${set}`, '/learn/:set', <AlgSetPage />)
    const hrefs = [...markup.matchAll(new RegExp(`href="/learn/${set}/([^"]+)"`, 'g'))].map((match) => match[1])
    expect(hrefs).toHaveLength(count)
    expect(hrefs).toEqual(groupsOfSet(set).flatMap((group) => casesOfSet(set).filter((entry) => entry.group === group.id).map((entry) => entry.id)))
    expect(markup).toContain('aria-label="Tìm trường hợp"')
    expect(markup).toContain('aria-label="Trạng thái học"')
    expect(markup).not.toMatch(unavailable)
  })

  it('keeps case navigation, custom formula and status without education or 3D controls', () => {
    const first = casesOfSet('pll')[0]
    const markup = render(`/learn/pll/${first.id}`, '/learn/:set/:caseId', <AlgCasePage />)
    expect(markup).toContain('aria-label="Điều hướng trường hợp"')
    expect(markup).toContain('aria-labelledby="formula-variants-title"')
    expect(markup).toContain('for="custom-algorithm"')
    expect(markup).toContain('aria-label="Tiến độ học"')
    expect(markup).not.toMatch(unavailable)
  })
})

it('retains the notation module and exposes its controls in Vietnamese', () => {
  const markup = render('/learn/notation', '/learn/notation', <NotationPage />)
  expect(markup).toContain('aria-label="Xoay U"')
  expect(markup).toContain('aria-label="Xoay M2"')
  expect(markup).toContain('aria-label="Chuỗi nước xoay"')
  expect(markup).toContain('Cách cầm và quy ước')
  expect(markup).toContain('disabled=""')
})
