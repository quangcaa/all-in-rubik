/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Solve } from '@rubik/shared/lib/types'

const harness = vi.hoisted(() => ({
  state: [] as unknown[], cursor: 0, confirmBeforeDelete: true,
  confirm: vi.fn(), remove: vi.fn(), update: vi.fn(),
  effects: [] as (() => void | (() => void))[],
}))
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = harness.cursor++
    if (!(index in harness.state)) harness.state[index] = initial
    return [harness.state[index], (value: unknown) => { harness.state[index] = value }]
  },
  useMemo: (factory: () => unknown) => factory(),
  useEffect: (effect: () => void | (() => void)) => { harness.effects.push(effect) },
  useRef: () => ({ current: null }),
  useId: () => 'history',
}))
vi.mock('../../store/settings', () => ({ useSettings: () => harness.confirmBeforeDelete }))
vi.mock('@rubik/shared/components/dialogs', () => ({ confirmDialog: harness.confirm }))
vi.mock('../../db/db', () => ({ db: { solves: { delete: harness.remove, update: harness.update } } }))
vi.mock('./solve-detail-modal', () => ({ SolveDetailModal: () => <div data-modal="solve" /> }))
vi.mock('./AverageDetailModal', () => ({ AverageDetailModal: () => <div data-modal="average" /> }))

import { SolveList, setPenalty } from './SolveList'
import { SolveDetailModal } from './solve-detail-modal'
import { AverageDetailModal } from './AverageDetailModal'
import { formatDate } from '@rubik/shared/lib/format'

const solves: Solve[] = Array.from({ length: 12 }, (_, i) => ({
  id: `s${i + 1}`, sessionId: 'session', time: (i + 10) * 1000, penalty: 'none',
  scramble: `R U${i + 1}`, createdAt: 1700000000000 + i * 86400000,
  ...(i === 4 ? { comment: 'Good cross' } : {}),
}))
const times = solves.map((solve) => solve.time)
type NodeProps = { children?: ReactNode; [key: string]: unknown }
function nodes(tree: ReactNode): ReactElement<NodeProps>[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes)
  if (!isValidElement<NodeProps>(tree)) return []
  return [tree, ...nodes(tree.props.children)]
}
function render(list = solves, effective = times) {
  harness.cursor = 0
  harness.effects = []
  const tree = SolveList({ solves: list, times: effective, precision: 2, event: '333' })
  return { html: renderToStaticMarkup(tree), nodes: nodes(tree) }
}
function button(label: string) {
  const node = render().nodes.find((node) => node.type === 'button' && node.props['aria-label'] === label)
  expect(node, label).toBeDefined()
  return node!
}
function click(node: ReactElement<NodeProps>) {
  return (node.props.onClick as () => unknown)()
}
function search(query: string) {
  if (!button('Search solves').props['aria-expanded']) click(button('Search solves'))
  const input = render().nodes.find((node) => node.type === 'input')!
  ;(input.props.onChange as (event: unknown) => void)({ target: { value: query } })
  return render()
}

beforeEach(() => {
  harness.state = []
  harness.cursor = 0
  harness.confirmBeforeDelete = true
  vi.clearAllMocks()
  harness.confirm.mockResolvedValue(true)
})

afterEach(() => vi.unstubAllGlobals())

function setRef(node: ReactElement<NodeProps>, current: unknown) {
  ;(node.props.ref as { current: unknown }).current = current
}

function searchRegion(result = render()) {
  return result.nodes.find((node) => node.props.role === 'search')!
}

describe('minimal solve history (SSR and captured callbacks, not browser layout)', () => {
  it('keeps the collapsed search mounted, inert and connected to its toggle', () => {
    const result = render()
    const region = searchRegion(result)
    expect(region.props['data-open']).toBe(false)
    expect(region.props.inert).toBe(true)
    expect(region.props['aria-hidden']).toBe(true)
    const toggle = result.nodes.find((node) => node.props.className === 'solve-search-toggle icon-action')!
    expect(toggle.props['aria-controls']).toBe(region.props.id)
    expect(toggle.props['aria-expanded']).toBe(false)
    expect(result.nodes.find((node) => node.type === 'input')!.props.autoFocus).toBeUndefined()
    click(toggle)
    const opened = render()
    expect(searchRegion(opened).props['data-open']).toBe(true)
    expect(searchRegion(opened).props.inert).toBe(false)
    expect(searchRegion(opened).props['aria-hidden']).toBe(false)
    const focus = vi.fn()
    setRef(opened.nodes.find((node) => node.type === 'input')!, { focus })
    harness.effects[0]()
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true })
    click(button('Search solves'))
    expect(searchRegion().props.inert).toBe(true)
  })

  it('isolates keyboard events and Escape clears search, collapses it and restores focus', () => {
    const result = search('#5')
    const region = searchRegion(result)
    const focus = vi.fn()
    setRef(result.nodes.find((node) => node.props.className === 'solve-search-toggle icon-action')!, { focus })
    const event = { key: 'Escape', stopPropagation: vi.fn(), preventDefault: vi.fn() }
    ;(region.props.onKeyDown as (event: unknown) => void)(event)
    expect(event.stopPropagation).toHaveBeenCalledOnce()
    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(focus).toHaveBeenCalledOnce()
    const closed = render()
    expect(searchRegion(closed).props.inert).toBe(true)
    expect(closed.nodes.find((node) => node.type === 'input')!.props.value).toBe('')
    expect(closed.html).toContain('Open solve 12: 21.00')
    for (const node of [region, result.nodes.find((node) => node.props.className === 'solve-search-toggle icon-action')!]) {
      for (const handler of ['onKeyDown', 'onKeyUp']) {
        const key = { key: ' ', stopPropagation: vi.fn(), preventDefault: vi.fn() }
        ;(node.props[handler] as (event: unknown) => void)(key)
        expect(key.stopPropagation).toHaveBeenCalledOnce()
        expect(key.preventDefault).not.toHaveBeenCalled()
      }
    }
  })

  it('closes empty search only on outside pointerdown and removes the listener', () => {
    class Target {}
    vi.stubGlobal('Node', Target)
    const addEventListener = vi.fn()
    const removeEventListener = vi.fn()
    vi.stubGlobal('document', { addEventListener, removeEventListener })
    const result = search('   ')
    const inside = new Target()
    const toggle = new Target()
    setRef(searchRegion(result), { contains: (target: unknown) => target === inside })
    setRef(result.nodes.find((node) => node.props.className === 'solve-search-toggle icon-action')!, { contains: (target: unknown) => target === toggle })
    const cleanup = harness.effects[1]()
    const listener = addEventListener.mock.calls[0][1] as (event: unknown) => void
    listener({ target: inside })
    expect(searchRegion().props['data-open']).toBe(true)
    listener({ target: toggle })
    expect(searchRegion().props['data-open']).toBe(true)
    listener({ target: new Target() })
    expect(searchRegion().props['data-open']).toBe(false)
    cleanup?.()
    expect(removeEventListener).toHaveBeenCalledExactlyOnceWith('pointerdown', listener)
    search('#5')
    addEventListener.mockClear()
    harness.effects[1]()
    expect(addEventListener).not.toHaveBeenCalled()
  })

  it('renders newest first with five columns, search-only index heading and visible original numbers', () => {
    const { html, nodes } = render()
    const labels = nodes.filter((node) => node.type === 'button').map((node) => node.props['aria-label'])
    expect(labels.filter((label) => typeof label === 'string' && label.startsWith('Open solve'))).toEqual(
      [...solves].reverse().map((solve, i) => `Open solve ${12 - i}: ${(solve.time / 1000).toFixed(2)}${i === 11 ? ', session best' : ''}`),
    )
    const headers = nodes.filter((node) => node.type === 'th')
    expect(headers).toHaveLength(5)
    expect(nodes.filter((node) => node.type === 'td')).toHaveLength(solves.length * 5)
    expect(renderToStaticMarkup(headers[0])).toContain('aria-label="Search solves"')
    expect(nodes.filter((node) => node.props.className === 'solve-search-toggle icon-action')).toHaveLength(1)
    expect(renderToStaticMarkup(headers[0])).not.toMatch(/Time|>#</)
    expect(renderToStaticMarkup(headers[1])).toBe('<th scope="col">Time</th>')
    expect(nodes.filter((node) => node.props.className === 'solve-index-number').map((node) => node.props.children)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
    const indexCell = nodes.find((node) => node.props.className === 'solve-index')!
    expect(renderToStaticMarkup(indexCell)).toContain('aria-label="Delete solve 12"')
    const noteCell = nodes.find((node) => node.props.className === 'solve-index' && renderToStaticMarkup(node).includes('Has notes'))!
    expect(renderToStaticMarkup(noteCell)).toContain('title="Good cross"')
    for (const timeCell of nodes.filter((node) => node.props.className === 'solve-time')) {
      expect(renderToStaticMarkup(timeCell)).not.toMatch(/solve-delete|solve-note-marker|solve-search|solve-pb-label/)
    }
    expect(html).not.toMatch(/solve-time-heading|solve-time-content|>#</)
    expect(html).toContain('>mo3</th>')
    expect(html).toContain('>ao5</th>')
    expect(html).toContain('>ao12</th>')
    expect(html).toContain('Has notes')
    expect(html).toContain('session best')
    expect(html).not.toMatch(/<select|All solves|Newest|Oldest|Fastest|solve-summary|solve-tools|solve-quick-edit|Open latest/)
  })

  it('keeps insufficient rolling windows disabled and displays known chronological averages', () => {
    const { nodes } = render()
    const average = (label: string) => nodes.find((node) => node.props['aria-label'] === label)
    expect(average('View mo3 ending at solve 1: -')?.props.disabled).toBe(true)
    expect(average('View ao5 ending at solve 4: -')?.props.disabled).toBe(true)
    expect(average('View ao12 ending at solve 11: -')?.props.disabled).toBe(true)
    expect(average('View mo3 ending at solve 3: 11.00')?.props.disabled).toBe(false)
    expect(average('View ao5 ending at solve 5: 12.00')?.props.disabled).toBe(false)
    expect(average('View ao12 ending at solve 12: 15.50')?.props.disabled).toBe(false)
  })

  it('uses effective +2 values and csTimer DNF trimming without changing recorded solves', () => {
    const list = solves.slice(0, 5).map((solve, i) => ({ ...solve, penalty: i === 0 ? 'DNF' as const : i === 1 ? '+2' as const : 'none' as const }))
    const { html } = render(list, [Infinity, 13000, 12000, 13000, 14000])
    expect(html).toContain('Open solve 2: 13.00+')
    expect(html).toContain('View mo3 ending at solve 3: DNF')
    expect(html).toContain('View ao5 ending at solve 5: 13.33')
    expect(render(list, [Infinity, Infinity, 12000, 13000, 14000]).html).toContain('View ao5 ending at solve 5: DNF')
  })

  it.each([
    ['#5', [5]], ['Good*cross', [5]], ['R U?', [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]],
    ['14.0?', [5]],
  ])('searches %s without renumbering the original rows', (query, expected) => {
    const { nodes } = search(query)
    const indices = nodes.filter((node) => node.type === 'button' && String(node.props['aria-label']).startsWith('Open solve ')).map((node) => Number(String(node.props['aria-label']).match(/^Open solve (\d+):/)![1]))
    expect(indices).toEqual(expected)
    expect(nodes.filter((node) => node.props.className === 'solve-index-number').map((node) => node.props.children)).toEqual(expected)
  })

  it('searches dates and preserves full-session averages and modal indices after search', () => {
    expect(search(formatDate(solves[4].createdAt)).html).toContain('Open solve 5: 14.00')
    search('#5')
    click(button('View ao5 ending at solve 5: 12.00'))
    let modal = render().nodes.find((node) => node.type === AverageDetailModal)!
    expect(modal.props.solves).toEqual(solves.slice(0, 5))
    expect(modal.props.title).toBe('ao5 · #1–#5')
    ;(modal.props.onClose as () => void)()
    click(button('Open solve 5: 14.00'))
    modal = render().nodes.find((node) => node.type === SolveDetailModal)!
    expect(modal.props.solve).toEqual(solves[4])
    expect(modal.props.index).toBe(4)
    ;(modal.props.onClose as () => void)()
    expect(render().nodes.some((node) => node.type === SolveDetailModal)).toBe(false)
  })

  it('clears unmatched searches without an all-solves action and handles empty sessions', () => {
    const result = search('missing-phrase')
    expect(result.html).toContain('No solves match your search')
    expect(result.html).not.toContain('Show all solves')
    click(result.nodes.find((node) => node.type === 'button' && node.props.children === 'Clear search')!)
    expect(render().html).toContain('Open solve 12: 21.00')
    expect(searchRegion().props['aria-hidden']).toBe(true)
    expect(render([], []).html).toContain('No solves yet')
  })

  it.each([true, false])('honors deletion confirmation result %s for the original solve id', async (approved) => {
    search('#5')
    harness.confirm.mockResolvedValue(approved)
    await click(button('Delete solve 5'))
    expect(harness.confirm).toHaveBeenCalledExactlyOnceWith('Delete this solve? This cannot be undone.')
    if (approved) expect(harness.remove).toHaveBeenCalledExactlyOnceWith('s5')
    else expect(harness.remove).not.toHaveBeenCalled()
  })

  it('deletes directly only when confirmation is disabled and retains the shared penalty helper', async () => {
    harness.confirmBeforeDelete = false
    await click(button('Delete solve 12'))
    expect(harness.confirm).not.toHaveBeenCalled()
    expect(harness.remove).toHaveBeenCalledExactlyOnceWith('s12')
    await setPenalty('s12', '+2')
    expect(harness.update).toHaveBeenCalledExactlyOnceWith('s12', { penalty: '+2' })
  })

  it('fills the Solves panel without a tab inset and keeps a quiet, balanced table (CSS contract)', () => {
    const css = readFileSync(new URL('./timerModules.css', import.meta.url), 'utf8')
    const rule = (selector: string) => {
      const start = css.indexOf(`${selector} {`)
      expect(start, selector).toBeGreaterThanOrEqual(0)
      return css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
    }
    const body = rule('.timer-module-slot > .timer-module-body.module-type-solves')
    expect(body).toMatch(/padding:\s*6px;/)
    expect(body).toContain('background: var(--timer-surface);')
    expect(body).toMatch(/overflow:\s*hidden;/)
    expect(rule('.timer-module-slot > .timer-module-body')).toContain('padding: var(--module-tab-inset) 0 0;')
    expect(rule('.timer-module-slot .module-type-solves .solve-browser')).toMatch(/flex:\s*1;[^}]*margin:\s*0;[^}]*padding:\s*0;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table-scroll')).toMatch(/flex:\s*1;[^}]*min-height:\s*0;[^}]*margin:\s*0;[^}]*padding:\s*0;[^}]*overflow:\s*auto;/)
    const table = rule('.timer-module-slot .module-type-solves .solve-table')
    expect(table).toMatch(/width:\s*100%;/)
    expect(table).toMatch(/min-width:\s*300px;\s*table-layout:\s*fixed;/)
    for (const selector of ['.timer-module-slot .module-type-solves .solve-browser', '.timer-module-slot .module-type-solves .solve-table-scroll', '.timer-module-slot .module-type-solves .solve-table']) {
      expect(rule(selector)).toContain('background: var(--timer-surface);')
    }
    expect(table).toMatch(/margin:\s*0;\s*border:\s*0;\s*border-spacing:\s*0;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table td')).toContain('width: calc((100% - var(--history-index-width)) / 4);')
    expect(rule('.timer-module-slot .module-type-solves .solve-table .solve-index')).toContain('width: var(--history-index-width); padding: 0; text-align: center;')
    expect(rule('.timer-module-slot .module-type-solves .solve-table .solve-search-toggle')).toContain('width: 100%;')
    expect(css).not.toMatch(/solve-time-heading|solve-time-content|td:nth-child/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table td')).toMatch(/border:\s*0;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table th')).toMatch(/position:\s*sticky;\s*top:\s*0;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table td button')).toMatch(/font-size:\s*14px;\s*font-weight:\s*400;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table th')).toMatch(/font-size:\s*16px;\s*font-weight:\s*500;\s*color:\s*var\(--timer-ink\);/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table .solve-time-value')).toMatch(/font-weight:\s*400;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table td .solve-time-value:hover:not(:disabled)')).toMatch(/font-weight:\s*600;/)
    expect(rule('.timer-module-slot .module-type-solves .solve-table .solve-time-value')).not.toContain('font-size')
    const solveFontSizes = [...css.matchAll(/([^{}]*solve-table[^{}]*)\{([^{}]*)\}/g)].filter((match) => !match[1].includes('th')).flatMap((match) => [...match[2].matchAll(/font-size:\s*([^;]+);/g)].map((size) => size[1]))
    expect(solveFontSizes.length).toBeGreaterThan(0)
    expect(solveFontSizes.every((size) => size === '14px')).toBe(true)
    expect(rule('.timer-module-slot .module-type-solves .solve-empty')).toContain('font-size: 14px;')
    const search = rule('.timer-module-slot .solve-search')
    expect(search).toMatch(/display:\s*grid;[^}]*grid-template-rows:\s*0fr;[^}]*opacity:\s*0;/)
    expect(search).toMatch(/padding:\s*0;\s*border:\s*0;/)
    expect(search).toContain('transition: grid-template-rows 180ms ease, opacity 180ms ease;')
    expect(rule('.timer-module-slot .solve-search[data-open=true]')).toMatch(/grid-template-rows:\s*1fr;\s*opacity:\s*1;/)
    expect(rule('.timer-module-slot .solve-search-inner')).toMatch(/min-height:\s*0;\s*overflow:\s*hidden;/)
    expect(rule('.timer-module-slot .solve-search input')).toContain('padding: 7px 9px;')
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.timer-module-slot \*[^}]*transition: none !important;/)
    const hover = rule('.timer-module-slot .module-type-solves .solve-table tr:hover td')
    expect(hover.trim()).toBe('background: var(--item-hover-bg);')
    expect(rule('.timer-module-slot > .timer-module-toolbar')).toMatch(/position:\s*absolute;[^}]*z-index:\s*2;/)
    expect(rule('.timer-module-slot > .timer-module-toolbar')).toContain('transform: translateY(-50%);')
  })

  it('retains long timing text and source-level scrolling/accessibility contracts', () => {
    const long = { ...solves[0], time: 360000000, penalty: 'DNF' as const }
    expect(render([long], [Infinity]).html).toContain('DNF(100:00:00.00)')
    const css = readFileSync(new URL('./timerModules.css', import.meta.url), 'utf8')
    const shared = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
    expect(css).toContain('.timer-module-slot > .timer-module-body.module-type-solves { padding: 6px; background: var(--timer-surface); overflow: hidden; }')
    expect(css).toContain('min-width: 300px; table-layout: fixed;')
    expect(css).not.toMatch(/solve-tools|solve-summary|text-overflow: ellipsis; font-family: inherit/)
    expect(shared).toContain('.solve-table-scroll { flex: 1; min-height: 0; overflow: auto; }')
    expect(shared).toContain('.solve-index:focus-within .solve-delete')
    expect(shared).toContain('.solve-table tr:hover .solve-delete')
    expect(shared).toContain('--history-index-width: 36px;')
    expect(shared).toContain('--history-index-width: 44px;')
    expect(shared).toContain('.solve-table .solve-index .solve-delete { position: absolute; inset: 0;')
    expect(shared).toContain('.solve-index:focus-within .solve-note-marker { opacity: 0; }')
    expect(shared).toContain('.solve-index-number, .solve-index .solve-note-marker { opacity: 0; }')
    expect(shared).not.toMatch(/solve-time-heading|solve-time-content|solve-time:focus-within|solve-table td:nth-child/)
    expect(shared).toContain('width: 44px; min-width: 44px; min-height: 44px; opacity: 1;')
  })
})
