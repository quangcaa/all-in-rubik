import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { BEGINNER_STEPS } from '../../data/beginner'
import { casesOfSet } from '../../data/algs'

vi.mock('./shared', async (importOriginal) => ({
  ...await importOriginal<typeof import('./shared')>(),
  useAlgProgressMap: () => new Map(),
}))
vi.mock('../../components/cube/TwistyCube', () => ({ TwistyCube: () => <div data-testid="cube" /> }))

import BeginnerPage from './beginner/BeginnerPage'
import NotationPage from './notation/NotationPage'
import AlgSetPage from './cfop/AlgSetPage'
import AlgCasePage from './cfop/AlgCasePage'

const render = (path: string, route: string, element: React.ReactNode) => renderToStaticMarkup(
  <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>,
)

describe('Academy route presentation', () => {
  it('retains all seven beginner lessons and uses the shared speed control', () => {
    const markup = render('/learn/beginner', '/learn/beginner', <BeginnerPage />)
    for (const step of BEGINNER_STEPS) {
      expect(markup).toContain(`id="${step.id}"`)
      expect(markup).toContain(step.goal.replaceAll('&', '&amp;'))
    }
    expect(markup).toContain('aria-label="Animation speed"')
    expect(markup).toContain('role="combobox"')
    expect(markup).toContain('data-slot="select-trigger"')
  })

  it('labels notation controls and exposes the entire sequence', () => {
    const markup = render('/learn/notation', '/learn/notation', <NotationPage />)
    expect(markup).toContain('aria-label="Apply U"')
    expect(markup).toContain('aria-label="Apply M2"')
    expect(markup).toContain('aria-label="Move sequence"')
    expect(markup).toContain('Grip and conventions')
    expect(markup).toContain('disabled=""')
  })

  it.each(['f2l', 'oll', 'pll'] as const)('renders %s catalog controls, progress and case links', (set) => {
    const markup = render(`/learn/${set}`, '/learn/:set', <AlgSetPage />)
    expect(markup).toContain('aria-label="Search cases"')
    expect(markup).toContain('aria-label="Learning status"')
    expect(markup).toContain('aria-label="Learned cases"')
    expect(markup).toContain(`/learn/${set}/${casesOfSet(set)[0].id}`)
    expect(markup).toContain('data-slot="select-trigger"')
  })

  it('keeps case navigation, playback, custom algorithm and progress accessible', () => {
    const first = casesOfSet('pll')[0]
    const markup = render(`/learn/pll/${first.id}`, '/learn/:set/:caseId', <AlgCasePage />)
    expect(markup).toContain('aria-label="Academy navigation"')
    expect(markup).toContain('aria-label="Jump to start"')
    expect(markup).toContain('aria-label="Playback speed"')
    expect(markup).toContain('for="custom-algorithm"')
    expect(markup).toContain('aria-label="Learning progress"')
    expect(markup).toContain(`/trainer?case=${first.id}`)
    expect(markup).toContain('aria-current="page"')
    expect(markup).toContain('data-slot="select-trigger"')
  })
})
