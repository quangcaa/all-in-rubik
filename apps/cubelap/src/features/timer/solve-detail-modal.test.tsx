import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { EventId } from '@rubik/shared/lib/events'
import type { Solve } from '@rubik/shared/lib/types'
import { SolveDetailModal } from './solve-detail-modal'

vi.mock('@rubik/shared/components/Modal', () => ({
  Modal: ({ title, headerActions, children }: { title: string; headerActions: ReactNode; children: ReactNode }) =>
    <section aria-label={title}><header>{headerActions}</header>{children}</section>,
}))
vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => ({ name: 'Practice session', event: '333' }) }))
vi.mock('./ScramblePreview', () => ({
  ScramblePreview: ({ event, scramble, mode }: { event: EventId; scramble: string; mode: string }) =>
    <div data-preview-event={event} data-preview-scramble={scramble} data-preview-mode={mode} />,
}))
vi.mock('./SolveReplay', () => ({ SolveReplay: () => <div>Smart cube replay</div> }))

const solve: Solve = { id: 'solve', sessionId: 'session', time: 12340, penalty: 'none', scramble: "R U R' U'", createdAt: 1700000000000 }
const render = (changes: Partial<Solve> = {}) => renderToStaticMarkup(
  <SolveDetailModal solve={{ ...solve, ...changes }} index={6} precision={2} event="333" onClose={() => {}} />,
)

describe('solve detail content (static markup, not interaction tests)', () => {
  it('shows the result, local session, toolbar, and real copy actions', () => {
    const html = render()
    expect(html).toContain('Solve #7')
    expect(html).toContain('12.34')
    expect(html).toContain('Practice session')
    expect(html).toContain('Edit notes')
    expect(html).toContain('Copy scramble')
    expect(html).toContain('Copy result')
    expect(html).not.toContain('Share Link')
  })

  it('provides linked tabs, a 2D preview, and a labelled notes field', () => {
    const html = render({ comment: 'Good cross' })
    expect(html).toContain('role="tablist"')
    expect(html).toContain('aria-selected="true"')
    expect(html.match(/role="tabpanel"/g)).toHaveLength(2)
    expect(html).toContain('data-preview-mode="2D"')
    expect(html).toContain('data-preview-scramble="R U R&#x27; U&#x27;"')
    expect(html).toContain('Notes for this solve')
    expect(html).toContain('Good cross')
    expect(html).toContain('role="status"')
  })

  it('keeps penalty selection and the original recorded time visible', () => {
    const html = render({ penalty: '+2' })
    expect(html).toContain('14.34+')
    expect(html).toContain('aria-pressed="true">+2')
    expect(html).toContain('Recorded time 12.34')
  })

  it('only offers replay when smart-cube moves are recorded', () => {
    expect(render()).not.toContain('>Replay<')
    expect(render({ moves: 'R U' })).toContain('>Replay<')
  })

  it('does not invent a scramble or preview for imported solves without one', () => {
    const html = render({ scramble: '' })
    expect(html).toContain('No scramble recorded for this solve.')
    expect(html).not.toContain('data-preview-mode')
    expect(html).toContain('disabled="">Copy scramble')
  })

  it('keeps imported solves with invalid timestamps viewable', () => {
    expect(render({ createdAt: 1e20 })).toContain('Date unavailable')
  })
})
