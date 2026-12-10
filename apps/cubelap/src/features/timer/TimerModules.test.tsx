/// <reference types="node" />
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import { readFileSync } from 'node:fs'
const moduleStyles = readFileSync(new URL('./timerModules.css', import.meta.url), 'utf8')
const moduleSource = readFileSync(new URL('./TimerModules.tsx', import.meta.url), 'utf8')
const chartSource = readFileSync(new URL('./ChartModule.tsx', import.meta.url), 'utf8')
vi.mock('@rubik/shared/components/cube/TwistyCube', () => ({
  TwistyCube: ({ puzzle, setupAlg, visualization }: { puzzle: string; setupAlg: string; visualization: string }) =>
    <div data-preview-puzzle={puzzle} data-preview-scramble={setupAlg} data-preview-mode={visualization} />,
}))
vi.mock('../../store/settings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../store/settings')>()
  return { ...actual, useSettings: Object.assign((selector = (state: ReturnType<typeof actual.useSettings.getState>) => state) => selector(actual.useSettings.getState()), actual.useSettings) }
})
vi.mock('./useCurrentSession', () => ({ useCurrentSession: () => ({ solves: [], times: [], session: { event: '333' } }) }))
vi.mock('@rubik/shared/components/Modal', () => ({ Modal: ({ open, children }: { open: boolean; children: ReactNode }) => open ? children : null }))
import { LastSolveModule, TimerModules } from './TimerModules'
import { ChartModule } from './ChartModule'
import { distributionRangeLabel } from './moduleStats'
import { StatsPanel } from './StatsPanel'
import type { Solve } from '@rubik/shared/lib/types'
import { TimerWorkspace } from './TimerWorkspace'
const widgets = { history: <div>History content</div>, preview: <div>Preview content</div> }
const render = (types: TimerModule[], disabled = false) => {
  useSettings.setState({ timerModules: types })
  return renderToStaticMarkup(<TimerModules disabled={disabled} widgets={widgets} />)
}
beforeEach(() => useSettings.setState({ ...DEFAULT_SETTINGS }))
describe('selectable timer modules', () => {
  it.each(MODULE_OPTIONS)('renders $label without a missing-module fallback', ({ value, label }) => {
    const markup = render([value, 'none', 'none'])
    expect(markup).toContain(`module-type-${value}`)
    expect(markup).toContain(`title="${label}"`)
    expect(markup).toContain('data-slot="select-trigger"')
    expect(markup).toContain('role="combobox"')
    expect(markup).toContain('aria-expanded="false"')
    if (value === 'solves') expect(markup).toContain('History content')
    if (value === 'scramble') expect(markup).toContain('Preview content')
    if (value === 'stats') expect(markup).toContain('Customize Stats')
    if (value === 'last-solve' || value === 'time-graph' || value === 'time-distribution') expect(markup).toContain('No solves yet')
  })
  it('supports duplicate selections and disables all three triggers while busy', () => {
    const markup = render(['solves', 'solves', 'solves'], true)
    expect(markup.match(/History content/g)).toHaveLength(3)
    const triggers = markup.match(/<button\b[^>]*role="combobox"[^>]*>/g) ?? []
    expect(triggers).toHaveLength(3)
    for (const trigger of triggers) expect(trigger).toMatch(/\sdisabled=""/)
    expect(markup.match(/role="combobox"/g)).toHaveLength(3)
  })
  it('exposes a switch for every persisted slot, including the third and duplicate modules', () => {
    const markup = render(['stats', 'stats', 'scramble'])
    expect(markup).toContain('aria-label="Visible module"')
    expect(markup.match(/aria-controls=/g)).toHaveLength(3)
    expect(markup.match(/data-mobile-selected="true"/g)).toHaveLength(1)
    expect(markup.match(/data-mobile-selected="false"/g)).toHaveLength(2)
    expect(markup).toContain('3. Scramble')
    expect(markup).toContain('Preview content')
    expect(useSettings.getState().timerModules).toEqual(['stats', 'stats', 'scramble'])
  })
  it('names panels without persistent headings and keeps selectors disabled with an empty None panel', () => {
    const markup = render(['none', 'stats', 'scramble'], true)
    expect(markup.match(/class="timer-module-toolbar"/g)).toHaveLength(3)
    expect(markup).not.toContain('timer-module-controls')
    expect(markup).toContain('aria-label="Module 1: None"')
    expect(markup).toContain('aria-label="Module 2: Stats"')
    expect(markup).toContain('aria-label="Module 3: Scramble"')
    expect(markup).not.toContain('<h2')
    expect(markup).not.toContain('module-slot-number')
    expect(markup).not.toContain('Space for your practice')
    expect(markup).not.toContain('Choose module')
    expect(markup).toMatch(/<div\b[^>]*class="timer-module-body module-type-none"[^>]*>\s*<\/div>/)
    expect(markup.match(/role="combobox"[^>]*disabled=""/g)).toHaveLength(3)
    expect(markup).not.toContain('Current scramble ·')
    expect(markup).toContain('aria-label="Customize Stats"')
  })
  it('uses theme-aware module surfaces including scramble while preserving the None page background', () => {
    for (const selector of [
      '.cube-desk-panels > .timer-module-slot',
      '.timer-module-slot > .timer-module-body.module-type-scramble',
      '.timer-module-body.module-type-scramble > .module-scramble-preview',
    ]) {
      const rule = moduleStyles.split(`${selector} {`)[1]?.split('}')[0]
      expect(rule).toContain('background: var(--timer-surface);')
    }
    const none = moduleStyles.split('.cube-desk-panels > .timer-module-slot:has(> .module-type-none) {')[1]?.split('}')[0]
    expect(none).toContain('background: var(--timer-bg);')
  })
  it('keeps compact selectors discoverable by hover, keyboard, open state and touch', () => {
    expect(moduleStyles).toContain('@media (hover: hover) and (pointer: fine)')
    expect(moduleStyles).toContain('.timer-module-slot:hover .timer-module-toolbar')
    expect(moduleStyles).toContain('.timer-module-slot:has(:focus-visible) .timer-module-toolbar')
    expect(moduleStyles).not.toContain('.timer-module-slot:focus-within .timer-module-toolbar')
    expect(moduleStyles).toContain('.timer-module-toolbar:has([aria-expanded=true])')
    expect(moduleStyles).toMatch(/@media \(hover: none\), \(pointer: coarse\) \{\s*\.timer-module-slot > \.timer-module-toolbar \{ opacity: 1; pointer-events: auto; \}/)
    expect(moduleStyles).not.toContain('min-height: 48px')
    const markup = render(['none', 'none', 'none'])
    expect(markup).not.toContain('Space for your practice')
    expect(markup).not.toContain('Choose module')
    expect(markup.match(/<div\b[^>]*class="timer-module-body module-type-none"[^>]*>\s*<\/div>/g)).toHaveLength(3)
    const triggers = markup.match(/<button\b[^>]*role="combobox"[^>]*>/g) ?? []
    expect(triggers).toHaveLength(3)
    for (const trigger of triggers) expect(trigger).not.toMatch(/\sdisabled=""/)
  })
  it('keeps a stable desktop hover hit area above the panel while the tabs are hidden', () => {
    const bridge = moduleStyles.match(/@media \(min-width: 1024px\) and \(hover: hover\) and \(pointer: fine\) \{\s*\.timer-module-slot::before \{([^}]+)\}/)?.[1]
    expect(bridge).toBeDefined()
    expect(bridge).toMatch(/content:\s*''/)
    expect(bridge).toMatch(/position:\s*absolute/)
    expect(bridge).toMatch(/top:\s*calc\(-1 \* var\(--module-tab-inset\)\)/)
    expect(bridge).toMatch(/height:\s*var\(--module-tab-inset\)/)
    expect(bridge).toMatch(/left:\s*0/)
    expect(bridge).toMatch(/right:\s*0/)
    expect(bridge).toMatch(/z-index:\s*1/)
    expect(bridge).not.toMatch(/pointer-events:\s*none|opacity|transition|transform/)
    const toolbar = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar \{([^}]+)\}/)?.[1]
    expect(toolbar).toMatch(/z-index:\s*2/)
    const inset = Number(moduleStyles.match(/--module-tab-inset:\s*(\d+)px/)?.[1])
    const tabHeight = Number(moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar > button \{\s*min-height:\s*(\d+)px/)?.[1])
    expect(inset).toBeGreaterThanOrEqual(tabHeight / 2)
    expect(moduleStyles).toContain('.timer-module-slot:hover .timer-module-toolbar')
  })
  it('clips tabs onto the upper right edge without a toolbar row or clipped controls', () => {
    const toolbar = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar \{([^}]+)\}/)?.[1]
    expect(toolbar).toMatch(/position:\s*absolute/)
    expect(toolbar).toMatch(/top:\s*0/)
    expect(toolbar).toMatch(/right:\s*8px/)
    expect(toolbar).toMatch(/transform:\s*translateY\(-50%\)/)
    expect(toolbar).toMatch(/max-width:\s*calc\(100% - 16px\)/)
    expect(moduleStyles).not.toContain('timer-module-controls')
    expect(moduleStyles).toMatch(/\.cube-desk \.cube-desk-panels \{[^}]*overflow:\s*visible/)
    expect(moduleStyles).toMatch(/\.cube-desk-panels > \.timer-module-slot \{[^}]*overflow:\s*visible/)
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-body \{[^}]*padding:\s*var\(--module-tab-inset\) 0 0;[^}]*overflow:\s*auto/)
    expect(moduleStyles).toContain('--module-tab-inset: 20px')
    expect(moduleStyles).toContain('--module-tab-inset: 24px')
    expect(moduleStyles).toContain('row-gap: 24px')
    expect(moduleStyles).toContain('@media (prefers-reduced-motion: reduce)')
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-toolbar > button,[^}]*min-height:\s*44px/)
  })
  it('rounds desktop outer slot backgrounds and clips scrolling contents without clipping tabs', () => {
    expect(moduleStyles).toMatch(/@media \(min-width: 1024px\) \{\s*\.cube-desk-panels > \.timer-module-slot:first-of-type \{ border-top-left-radius: inherit; border-bottom-left-radius: inherit; \}\s*\.cube-desk-panels > \.timer-module-slot:last-of-type \{ border-top-right-radius: inherit; border-bottom-right-radius: inherit; \}/)
    const body = moduleStyles.match(/\.timer-module-slot > \.timer-module-body \{([^}]+)\}/)?.[1]
    expect(body).toMatch(/border-radius:\s*inherit/)
    expect(body).toMatch(/overflow:\s*auto/)
    const panels = moduleStyles.match(/\.cube-desk \.cube-desk-panels \{([^}]+)\}/)?.[1]
    const slot = moduleStyles.match(/\.cube-desk-panels > \.timer-module-slot \{([^}]+)\}/)?.[1]
    expect(panels).toMatch(/overflow:\s*visible/)
    expect(slot).toMatch(/overflow:\s*visible/)
    const globalStyles = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
    const sharedStyles = readFileSync(new URL('../../../../../packages/shared/src/index.css', import.meta.url), 'utf8')
    expect(sharedStyles).toMatch(/--app-panel-radius:\s*8px/)
    expect(globalStyles).toMatch(/\.cube-desk-panels \{[^}]*border-radius:\s*var\(--app-panel-radius\)/)
  })
  it('rounds every mobile slot and the switcher without retaining desktop divider borders', () => {
    const mobileStyles = moduleStyles.slice(moduleStyles.indexOf('@media (max-width: 1023px) {'), moduleStyles.indexOf('@media (max-width: 767px) {'))
    const slot = mobileStyles.match(/\.cube-desk-panels > \.timer-module-slot \{([^}]+)\}/)?.[1]
    expect(slot).toMatch(/border:\s*0;/)
    expect(slot).toMatch(/border-top:\s*1px solid var\(--timer-border\)/)
    expect(slot).toMatch(/border-radius:\s*inherit/)
    expect(slot).not.toMatch(/overflow:\s*(hidden|clip)/)
    expect(mobileStyles).toContain('.timer-module-slot[data-mobile-selected=false] { display: none; }')
    const switcher = mobileStyles.match(/\.timer-module-switcher \{([^}]+)\}/)?.[1]
    expect(switcher).toMatch(/border-top-left-radius:\s*inherit/)
    expect(switcher).toMatch(/border-top-right-radius:\s*inherit/)
    expect(switcher).toMatch(/overflow:\s*hidden/)
  })
  it('gives consistency an explanatory empty state instead of an empty chart', () => {
    const markup = renderToStaticMarkup(<ChartModule type="consistency" solves={[]} precision={2} />)
    expect(markup).toContain('No solves yet')
    expect(markup).toContain('last 14 days')
    expect(markup).not.toContain('recharts')
  })
  it.each(['time-graph', 'time-distribution'] as const)('explains all-DNF %s charts', (type) => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: 'DNF', scramble: 'R U', createdAt: Date.now() }
    expect(renderToStaticMarkup(<ChartModule type={type} solves={[solve]} precision={2} />)).toContain('all DNF')
  })
  it('keeps distribution focused on its accessible chart without extra text', () => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: 'none', scramble: 'R U', createdAt: Date.now() }
    const markup = renderToStaticMarkup(<ChartModule type="time-distribution" solves={[solve, { ...solve, id: 'dnf', penalty: 'DNF' }]} precision={2} />)
    expect(markup).toContain('aria-label="Time Distribution"')
    expect(markup).toContain('module-chart-canvas')
    expect(markup).not.toContain('module-chart-axis')
    expect(markup).not.toContain('module-chart-summary')
    expect(markup).not.toContain('<figcaption')
    expect(markup).not.toContain('Solves / time range')
    expect(markup).not.toContain('completed ·')
    expect(markup).not.toContain('DNF excluded')
    expect(chartSource).toContain('`Time range: ${label}`')
    expect(chartSource).not.toContain("label.split('–')[0]")
    expect(chartSource).toContain('day: distributionRangeLabel(bin.from, bin.to)')
    expect(chartSource).toContain('<YAxis allowDecimals={false}')
  })
  it.each([
    [12000, 12600, '12–12.6'],
    [1000, 1100, '1–1.1'],
    [58000, 60000, '58–1:00'],
    [60000, 60400, '1:00–1:00.4'],
    [120000, 180000, '2:00–3:00'],
  ] as const)('shows the complete %i–%i ms interval without redundant precision', (from, to, label) => {
    expect(distributionRangeLabel(from, to)).toBe(label)
  })
  it('keeps time graph focused on the chart without redundant headings or summaries', () => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: 'none', scramble: 'R U', createdAt: Date.now() }
    const markup = renderToStaticMarkup(<ChartModule type="time-graph" solves={[solve]} precision={2} />)
    expect(markup).toContain('aria-label="Time Graph"')
    expect(markup).not.toContain('module-chart-axis')
    expect(markup).not.toContain('<figcaption')
    expect(chartSource).toContain('name="Time"')
    expect(chartSource).toContain('name="ao5"')
    expect(chartSource).toContain('name="ao12"')
  })
  it('contains both bar chart overflows at the canvas without hiding scrollable panel content', () => {
    const canvas = moduleStyles.match(/:is\(\.module-type-consistency, \.module-type-time-distribution\) \.module-chart-canvas \{([^}]+)\}/)?.[1]
    expect(canvas).toMatch(/overflow:\s*clip/)
    const body = moduleStyles.match(/\.timer-module-slot > \.timer-module-body \{([^}]+)\}/)?.[1]
    expect(body).toMatch(/overflow:\s*auto/)
    const consistencyBody = moduleStyles.match(/\.timer-module-slot > \.timer-module-body.module-type-consistency \{([^}]+)\}/)?.[1]
    expect(consistencyBody).not.toMatch(/overflow/)
    const distributionBody = moduleStyles.match(/\.timer-module-slot > \.timer-module-body.module-type-time-distribution \{([^}]+)\}/)?.[1]
    expect(distributionBody).toMatch(/padding:\s*6px/)
    expect(distributionBody).not.toMatch(/overflow/)
    const sharedCanvas = moduleStyles.match(/\.module-chart-canvas \{([^}]+)\}/)?.[1]
    expect(sharedCanvas).not.toMatch(/overflow/)
    expect(chartSource).toContain('margin={{ left: 0, right: 16, top: 8, bottom: 0 }}')
    expect(chartSource).toContain('margin={{ left: 0, right: 0, top: 2, bottom: 0 }}')
    expect(chartSource).toContain('<YAxis allowDecimals={false} width="auto" tickMargin={4}')
    expect(chartSource).toContain('height={24}')
  })
  it('disables tooltip travel for both bar charts while retaining default in-chart positioning (source inspection)', () => {
    const tooltips = chartSource.match(/<Tooltip\b[^\n]+/g) ?? []
    expect(tooltips).toHaveLength(2)
    expect(tooltips[0]).not.toContain('isAnimationActive')
    expect(tooltips[1]).toContain('isAnimationActive={false}')
    expect(tooltips[1]).not.toMatch(/\b(?:position|portal|allowEscapeViewBox|wrapperStyle)=/)
    expect(tooltips[1]).toContain("formatter={(value) => [value, 'Solves']}")
  })
  it('shows only the latest result with compact event and localized date metadata', () => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: '+2', scramble: 'R U', createdAt: 1700000000000 }
    const markup = renderToStaticMarkup(<LastSolveModule solves={[{ ...solve, id: 'old', time: 99990, scramble: 'Old scramble' }, solve]} precision={2} event="333oh" />)
    expect(markup).toContain('Solve #2 · 3x3 One-Handed')
    expect(markup).toContain(`dateTime="${new Date(solve.createdAt).toISOString()}"`)
    expect(markup).toContain(new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(solve.createdAt))
    expect(markup).toContain('<div class="module-last-time">14.34+</div>')
    expect(markup).not.toContain('Open last solve')
    expect(markup).toContain('data-preview-puzzle="3x3x3"')
    expect(markup).toContain('data-preview-scramble="R U"')
    expect(markup).toContain('data-preview-mode="2D"')
    expect(markup).toContain('aria-label="Delete last solve"')
    expect(markup).not.toContain('role="dialog"')
    expect(markup).not.toContain('Delete this solve?')
    expect(markup.match(/<button\b/g)).toHaveLength(4)
    expect(markup).toContain('aria-label="View last solve details"')
    expect(markup).not.toContain('Old scramble')
    expect(markup).not.toContain('99.99')
    expect(markup).not.toContain('View details</span>')
    expect(markup).not.toContain('module-last-note')
    expect(markup).not.toContain('module-last-scramble')
    expect(markup).not.toContain('<summary>Scramble')
    expect(markup).not.toContain('twisty-player')
  })
  it.each(['none', '+2', 'DNF'] as const)('keeps exclusive explicit penalty controls for %s in initial SSR', (penalty) => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12345, penalty, scramble: '', createdAt: 1700000000000 }
    const markup = renderToStaticMarkup(<LastSolveModule solves={[solve]} precision={3} event="333" />)
    const buttons = markup.match(/<button[^>]*data-penalty=[^>]*>[^<]+<\/button>/g) ?? []
    expect(buttons).toHaveLength(2)
    expect(buttons.filter((button) => button.includes('aria-pressed="true"'))).toHaveLength(penalty === 'none' ? 0 : 1)
    if (penalty !== 'none') expect(buttons.find((button) => button.includes(`data-penalty="${penalty}"`))).toContain('aria-pressed="true"')
    expect(markup).not.toContain('>OK</button>')
    expect(markup).not.toContain('data-penalty="none"')
    expect(buttons.every((button) => !button.includes('disabled=""'))).toBe(true)
    expect(markup).toContain('aria-busy="false"')
    expect(markup).toContain(`<div class="module-last-time">${penalty === 'DNF' ? 'DNF(12.345)' : penalty === '+2' ? '14.345+' : '12.345'}</div>`)
    expect(markup).not.toContain('Open last solve')
    expect(markup).not.toContain('module-last-preview')
    expect(markup).not.toContain('No scramble recorded')
    expect(markup).not.toContain('role="alert"')
  })
  it('uses the existing unsupported-puzzle fallback rather than inventing a diagram', () => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: 'none', scramble: 'Custom moves', createdAt: 1700000000000 }
    const markup = renderToStaticMarkup(<LastSolveModule solves={[solve]} precision={2} event="other" />)
    expect(markup).toContain('Custom puzzle · no preview')
    expect(markup).not.toContain('data-preview-puzzle')
    expect(markup).not.toContain('module-last-scramble')
  })
  it('wires Info alone to details and keeps guarded toggle/delete contracts (source inspection, not clicks)', () => {
    const source = moduleSource.slice(moduleSource.indexOf('function LastSolveContent'))
    expect(source.match(/setDetail\(true\)/g)).toHaveLength(1)
    expect(source).toMatch(/className="module-last-info icon-action"[^\n]*onClick=\{\(\) => setDetail\(true\)\}/)
    expect(source).toContain("latest.penalty === penalty ? 'none' : penalty")
    expect(source).toContain('if (pending.current) return')
    expect(source).toContain("useSettings.getState().confirmBeforeDelete && !await confirmDialog('Delete this solve? This cannot be undone.')")
    expect(source).toContain('await db.solves.delete(latest.id)')
    expect(source).toContain('Could not delete this solve. Please try again.')
    expect(moduleSource).toContain('<LastSolveContent key={latest.id}')
  })
  it('renders an existing note safely and preserves full long scramble content', () => {
    const scramble = 'R U '.repeat(200)
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: 'none', scramble, comment: '<b>Good solve</b>\nNext note', createdAt: 1700000000000 }
    const markup = renderToStaticMarkup(<LastSolveModule solves={[solve]} precision={2} event="minx" />)
    expect(markup).toContain('Megaminx')
    expect(markup).toContain('<p class="module-last-note">&lt;b&gt;Good solve&lt;/b&gt;\nNext note</p>')
    expect(markup).not.toContain('module-last-scramble')
    expect(markup).not.toContain('<b>Good solve</b>')
  })
  it('keeps the Last Solve empty state minimal without controls or a redundant module title', () => {
    const markup = renderToStaticMarkup(<LastSolveModule solves={[]} precision={2} event="333" />)
    expect(markup).toContain('No solves yet')
    expect(markup).toContain('Complete a solve to see your latest result.')
    expect(markup).not.toContain('<button')
    expect(markup).not.toContain('<svg')
    expect(markup).not.toContain('<details')
    expect(markup).not.toContain('Last Solve')
  })
  it('scopes restrained Last Solve styling with wrapping and touch targets', () => {
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-body.module-type-last-solve \{[^}]*padding: 6px/)
    expect(moduleStyles).toMatch(/\.module-last-time \{[^}]*font-weight: 600;[^}]*font-variant-numeric: tabular-nums;[^}]*animation: none/)
    expect(moduleStyles).not.toContain('.module-last-time:hover')
    expect(moduleStyles).toMatch(/\.module-last-result \{[^}]*display: flex;[^}]*align-items: center/)
    expect(moduleStyles).toMatch(/\.module-last-preview \{[^}]*max-width: 220px; height: clamp\(120px, 36cqw, 152px\)/)
    expect(moduleStyles).toContain('.module-last-delete { margin-left: auto; }')
    expect(moduleStyles).toMatch(/\.module-last-info, \.module-last-delete, \.module-last-solve \.module-penalties button \{[^}]*min-width: 36px; min-height: 36px/)
    expect(moduleStyles).toMatch(/button\[aria-pressed=true\] \{[^}]*font-weight: 700/)
    expect(moduleStyles).toMatch(/\.module-last-actions \{[^}]*flex-wrap: wrap;[^}]*margin-top: auto/)
    expect(moduleStyles).not.toContain('.module-last-scramble')
    expect(moduleStyles).toContain('.module-last-solve .module-penalties button[data-penalty="+2"][aria-pressed=true] { color: #facc15; }')
    expect(moduleStyles).toContain('.module-last-solve .module-penalties button[data-penalty=DNF][aria-pressed=true] { color: #ef4444; }')
    expect(moduleStyles).toMatch(/@media \(max-width: 1023px\), \(pointer: coarse\) \{\s*\.module-last-info, \.module-last-delete, \.module-last-solve \.module-penalties button \{ min-width: 44px; min-height: 44px;/)
  })
  it('renders seven default metrics in four rows with current and PB averages paired without changing settings', () => {
    const blocks = useSettings.getState().statsBlocks.map((block) => ({ ...block }))
    const solves: Solve[] = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, sessionId: 'session', time: 10000 + i * 1000, penalty: 'none', scramble: 'R U', createdAt: i }))
    const markup = renderToStaticMarkup(<StatsPanel solves={solves} times={[]} averages={[]} precision={2} />)
    expect(markup).toContain('class="module-stats-grid" role="group" aria-label="Session statistics" aria-busy="false"')
    expect(markup).not.toContain('<table')
    expect(markup).not.toContain('ao12')
    expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(7)
    expect(markup.match(/data-featured="true"/g)).toHaveLength(1)
    expect((blocks.length + 1) / 2).toBe(4)
    expect(moduleStyles).toContain('flex-basis: clamp(220px, 28dvh, 320px)')
    expect(moduleStyles).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    expect(moduleStyles).toContain('.cube-stat-cell[data-featured=true] { grid-row: span 2; }')
    expect(markup).toMatch(/class="cube-stat-cell" data-featured="true"[^>]*aria-label="best session single"/)
    expect([...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      'pb', 'worst', 'avg', 'mo3', 'mo3 pb', 'ao5', 'ao5 pb',
    ])
    expect([...markup.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((match) => match[1])).toEqual([
      'best session single', 'worst session single', 'current session Mean',
      'current session mo3', 'best session mo3', 'current session ao5', 'best session ao5',
    ])
    expect(markup).toContain('style="color:var(--app-accent)"')
    expect(markup).toContain('style="color:#dc2626"')
    expect(markup).toMatch(/data-state="ready"[^>]*aria-label="current session Mean"[^>]*disabled=""[^>]*><span[^>]*>avg<\/span><span class="cube-stat-value">15.50<\/span>/)
    expect(useSettings.getState().statsBlocks).toEqual(blocks)
  })
  it('retains custom ao12 blocks beyond the four-row viewport instead of shrinking rows', () => {
    const blocks = [
      ...DEFAULT_SETTINGS.statsBlocks,
      { ...DEFAULT_SETTINGS.statsBlocks[4], averageCount: 12 },
      { ...DEFAULT_SETTINGS.statsBlocks[6], averageCount: 12 },
    ]
    useSettings.setState({ statsBlocks: blocks })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
    expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(9)
    expect(markup).toContain('>ao12</span>')
    expect(markup).toContain('>ao12 pb</span>')
    expect(useSettings.getState().statsBlocks).toEqual(blocks)
    const grid = moduleStyles.match(/\.customize-stats-preview\.cube-stats-grid \{([^}]+)\}/)?.[1]
    expect(grid).toContain('grid-auto-rows: max(44px, calc((100% - 12px) / 4))')
    expect(grid).toContain('overflow: auto')
    // Panel border (2px), outer padding (12px), then three 4px row gaps.
    for (const panelHeight of [220, 260, 320]) {
      const viewportHeight = panelHeight - 2 - 12
      const rowHeight = Math.max(44, (viewportHeight - 12) / 4)
      expect(4 * rowHeight + 3 * 4).toBe(viewportHeight)
      expect(5 * rowHeight + 4 * 4).toBeGreaterThan(viewportHeight)
      expect(14 + 22 + 2 * 4).toBeLessThanOrEqual(rowHeight)
    }
    expect(Math.max(44, (160 - 12) / 4)).toBe(44)
  })
  it('groups rolling averages by first-seen metric and scope with stable current, best and worst duplicates', () => {
    const average = DEFAULT_SETTINGS.statsBlocks[4]
    const blocks = [
      { ...average, sortBy: 'worst' as const, session: false },
      DEFAULT_SETTINGS.statsBlocks[2],
      { ...average, sortBy: 'best' as const },
      { ...average, session: false },
      { ...average, averageCount: 12 },
      { ...average, sortBy: 'best' as const, session: false, color: 'blue' as const },
      { ...average, averageCount: 0 },
      { ...average },
      { ...average, sortBy: 'best' as const, session: false, color: 'red' as const },
      { ...average, sortBy: 'worst' as const },
    ]
    useSettings.setState({ statsBlocks: blocks })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
    expect([...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      'avg', 'avg', 'ao5 · event', 'ao5 pb · event', 'ao5 pb · event', 'ao5 worst · event',
      'ao5', 'ao5 pb', 'ao5 worst', 'ao12',
    ])
    expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(blocks.length)
    expect(useSettings.getState().statsBlocks).toEqual(blocks)
    expect(useSettings.getState().statsBlocks).toBe(blocks)
    const preview = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} customize />)
    expect([...preview.matchAll(/aria-label="Block (\d+):/g)].map((match) => Number(match[1]))).toEqual([2, 7, 4, 6, 9, 1, 8, 3, 10, 5])
    expect(preview).toContain('aria-pressed="true" aria-label="Block 1: worst event ao5"')
    expect(preview).toMatch(/<h3[^>]*>Block 1<\/h3>/)
    expect([...preview.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      ...[...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1]),
      ...[...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1]),
    ])
    expect(useSettings.getState().statsBlocks).toEqual(blocks)
  })
  it('renders the focused editor with shadcn controls, accessible swatches and honest autosave status', () => {
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} customize />)
    expect(markup).toContain('aria-label="Stats preview"')
    expect(markup).toContain('class="module-stat-count">7/16</span>')
    expect(markup).toContain('Changes save automatically on this device')
    expect(markup).not.toContain('Saved to this device')
    expect(markup.match(/role="combobox"/g)).toHaveLength(2)
    expect(markup).toContain('Single</span>')
    expect(markup).toContain('Best</span>')
    expect(markup).toContain('aria-pressed="true">Session</button>')
    expect(markup).toContain('Only solves in the current session.')
    expect(markup.match(/class="module-stat-swatch"/g)).toHaveLength(9)
    expect(markup).toContain('aria-label="Accent value color" aria-pressed="true"')
    expect(markup).toContain('aria-label="Default value color" aria-pressed="false"')
    expect(markup).toContain('lucide-check')
    expect(markup).not.toContain('Stat color')
    const preview = markup.slice(markup.indexOf('aria-label="Select a stats block"'), markup.indexOf('Select a block to customize it.'))
    expect(preview.match(/aria-label="Block /g)).toHaveLength(7)
    expect(preview).not.toContain('disabled=""')
  })
  it.each([1, 16])('enforces editor add and remove boundaries for %i blocks in SSR', (length) => {
    useSettings.setState({ statsBlocks: Array.from({ length }, () => ({ ...DEFAULT_SETTINGS.statsBlocks[0] })) })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} customize />)
    const add = markup.match(/<button\b[^>]*>[^]*?Add block<\/button>/g)?.at(-1)?.split('<button').at(-1) ?? ''
    const remove = markup.slice(markup.indexOf('module-stat-remove')).split('</button>')[0]
    expect(add.includes('disabled=""')).toBe(length === 16)
    expect(remove.includes('disabled=""')).toBe(length === 1)
    expect(markup).toContain(`${length}/16</span>`)
    expect(markup.match(/aria-label="Block /g)).toHaveLength(length)
  })
  it('renders rolling count values, every preset and event scope without native dropdowns', () => {
    useSettings.setState({ statsBlocks: [{ ...DEFAULT_SETTINGS.statsBlocks[4], session: false, averageCount: 250, color: 'text' }] })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} customize />)
    expect(markup).toContain('Rolling average</span>')
    expect(markup).toMatch(/<input[^>]*type="number"[^>]*min="3"[^>]*max="10000"[^>]*aria-invalid="false"[^>]*aria-describedby="[^"]+-count-help"[^>]*value="250"/)
    const presets = markup.slice(markup.indexOf('aria-label="Average presets"'), markup.indexOf('<label', markup.indexOf('aria-label="Average presets"')))
    for (const value of [3, 5, 10, 12, 25, 50, 100, 250, 500, 1000]) expect(presets).toContain(`>${value}</button>`)
    expect(presets).toContain('aria-pressed="true">250</button>')
    expect(markup).toContain('aria-pressed="true">All event sessions</button>')
    expect(markup).toContain('Solves from every session for the current event.')
    expect(markup).toContain('aria-label="Default value color" aria-pressed="true"')
    expect(markup).toContain('background:var(--timer-ink)')
    const nativeSelects = markup.match(/<select\b[^>]*>/g) ?? []
    expect(nativeSelects).toHaveLength(2)
    for (const select of nativeSelects) expect(select).toContain('aria-hidden="true"')
  })
  it('explains mean accurately and disables the irrelevant overall-average result', () => {
    useSettings.setState({ statsBlocks: [DEFAULT_SETTINGS.statsBlocks[2]] })
    const mean = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} customize />)
    expect(mean).toContain('Mean (non-DNF)</span>')
    expect(mean).toContain('Arithmetic mean of all non-DNF solves, displayed as avg.')
    expect(mean.match(/role="combobox"/g)).toHaveLength(1)
    expect(mean).not.toContain('Number of solves')
    useSettings.setState({ statsBlocks: [{ ...DEFAULT_SETTINGS.statsBlocks[4], averageCount: 0 }] })
    const overall = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} customize />)
    expect(overall).toMatch(/<input[^>]*type="checkbox"[^>]*checked=""/)
    expect(overall.match(/<button[^>]*role="combobox"[^>]*disabled=""/g)).toHaveLength(1)
    expect(overall).toContain('Overall average always uses the current result.')
    expect(overall).not.toContain('Average presets')
    expect(overall).not.toContain('Number of solves')
  })
  it('bounds the mobile preview and keeps editor targets touch-sized without changing the main grid', () => {
    expect(moduleStyles).toContain('.module-stat-preview-section { position: sticky; top: 0;')
    expect(moduleStyles).toContain('.module-stat-preview-section { position: static; }')
    expect(moduleStyles).toContain('height: clamp(200px, 32dvh, 280px)')
    expect(moduleStyles).toContain('.customize-stats [data-slot=button] { min-height: 44px;')
    expect(moduleStyles).toContain('box-shadow: inset 0 0 0 2px var(--timer-accent)')
    expect(moduleStyles).toContain('.module-stat-presets { display: flex; flex-wrap: wrap;')
  })
  it('separates event scope, shows loading and preserves all 16 duplicate configured cells', () => {
    const single = DEFAULT_SETTINGS.statsBlocks[0]
    useSettings.setState({ statsBlocks: [single, { ...single, session: false }, ...Array.from({ length: 13 }, () => ({ ...single, color: 'blue' as const })), DEFAULT_SETTINGS.statsBlocks[1]] })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
    expect([...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1])).toEqual(['pb', 'pb · event', ...Array(13).fill('pb'), 'worst'])
    expect(markup.match(/aria-label="best session single"/g)).toHaveLength(14)
    expect(markup).toContain('aria-label="best event single" disabled=""')
    expect(markup).toContain('aria-label="worst session single"')
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('class="cube-stat-value">…</span>')
    expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(16)
    expect(markup.match(/data-state="missing"/g)).toHaveLength(16)
    expect(markup).not.toContain('style="color:')
    expect(markup).not.toContain('<table')
  })
  it('features only the first best single while preserving nonrolling order and duplicate blocks', () => {
    const blocks = [
      ...DEFAULT_SETTINGS.statsBlocks.slice(0, 3),
      ...(['current', 'best'] as const).flatMap((sortBy) => [3, 5, 12].map((averageCount) => ({ ...DEFAULT_SETTINGS.statsBlocks[3], sortBy, averageCount }))),
    ]
    blocks[0] = { ...blocks[1] }
    blocks[4] = { ...DEFAULT_SETTINGS.statsBlocks[0] }
    blocks[7] = { ...DEFAULT_SETTINGS.statsBlocks[0] }
    useSettings.setState({ statsBlocks: blocks })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
    const cells = markup.match(/<button\b[^>]*>/g) ?? []
    expect(cells).toHaveLength(9)
    expect(cells.filter((cell) => cell.includes('data-featured="true"'))).toEqual([cells[3]])
    expect([...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      'worst', 'worst', 'avg', 'pb', 'pb', 'mo3', 'mo3 pb', 'ao12', 'ao12 pb',
    ])
    expect(useSettings.getState().statsBlocks).toEqual(blocks)
    expect(markup).not.toContain('<table')
  })
  it('does not feature a sole PB or a layout without best singles', () => {
    for (const blocks of [[DEFAULT_SETTINGS.statsBlocks[0]], DEFAULT_SETTINGS.statsBlocks.slice(1)]) {
      useSettings.setState({ statsBlocks: blocks })
      const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
      expect(markup).not.toContain('data-featured')
      expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(blocks.length)
    }
  })
  it('uses short worst-average labels while preserving their full accessible names', () => {
    useSettings.setState({ statsBlocks: [{ ...DEFAULT_SETTINGS.statsBlocks[4], sortBy: 'worst' }] })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
    expect(markup).toContain('class="cube-stat-label">ao5 worst</span>')
    expect(markup).toContain('aria-label="worst session ao5"')
  })
  it('preserves a configured mean color even though its cell is disabled', () => {
    useSettings.setState({ statsBlocks: [{ ...DEFAULT_SETTINGS.statsBlocks[2], color: 'blue' }] })
    const solve: Solve = { id: 'mean', sessionId: 'session', time: 12345, penalty: 'none', scramble: 'R U', createdAt: 1 }
    const markup = renderToStaticMarkup(<StatsPanel solves={[solve]} times={[]} averages={[]} precision={3} />)
    expect(markup).toMatch(/data-state="ready"[^>]*aria-label="current session Mean"[^>]*disabled=""/)
    expect(markup).toContain('<span class="cube-stat-value" style="color:#2563eb">12.345</span>')
  })
  it('labels mean and overall averages without an irrelevant result prefix', () => {
    useSettings.setState({ statsBlocks: [
      { ...DEFAULT_SETTINGS.statsBlocks[2], sortBy: 'worst' },
      { ...DEFAULT_SETTINGS.statsBlocks[3], averageCount: 0, sortBy: 'best' },
    ] })
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[]} precision={2} />)
    expect([...markup.matchAll(/class="cube-stat-label">([^<]+)<\/span>/g)].map((match) => match[1])).toEqual(['avg', 'avg'])
    expect(markup).toContain('aria-label="worst session Mean"')
    expect(markup).toContain('aria-label="best session Overall average"')
    expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(2)
  })
  it('distinguishes missing values from a configured DNF average', () => {
    useSettings.setState({ statsBlocks: [DEFAULT_SETTINGS.statsBlocks[3], DEFAULT_SETTINGS.statsBlocks[4]] })
    const solves: Solve[] = Array.from({ length: 3 }, (_, i) => ({ id: `${i}`, sessionId: 'session', time: 12345, penalty: 'DNF', scramble: 'R U', createdAt: i }))
    const markup = renderToStaticMarkup(<StatsPanel solves={solves} times={[]} averages={[]} precision={2} />)
    expect(markup).toMatch(/data-state="ready"[^>]*aria-label="current session mo3"(?![^>]*disabled)[^>]*><span[^>]*>mo3<\/span><span[^>]*>DNF<\/span><\/button>/)
    expect(markup).toMatch(/data-state="missing"[^>]*aria-label="current session ao5"[^>]*disabled=""[^>]*><span[^>]*>ao5<\/span><span[^>]*>—<\/span><\/button>/)
    expect(markup.match(/class="cube-stat-cell"/g)).toHaveLength(2)
  })
  it.each([
    { penalty: 'none' as const, precision: 2 as const, expected: '12.34' },
    { penalty: '+2' as const, precision: 2 as const, expected: '14.34' },
    { penalty: 'none' as const, precision: 3 as const, expected: '12.345' },
    { penalty: '+2' as const, precision: 3 as const, expected: '14.345' },
  ])('formats single times with $penalty at precision $precision', ({ penalty, precision, expected }) => {
    useSettings.setState({ statsBlocks: [DEFAULT_SETTINGS.statsBlocks[0]] })
    const solve: Solve = { id: '1', sessionId: 'session', time: 12345, penalty, scramble: 'R U', createdAt: 1 }
    const markup = renderToStaticMarkup(<StatsPanel solves={[solve]} times={[]} averages={[]} precision={precision} />)
    expect(markup).toContain(`>${expected}</span></button>`)
    expect(markup).not.toContain('disabled=""')
  })
  it('preserves the missing PB state when all singles are DNF', () => {
    useSettings.setState({ statsBlocks: [DEFAULT_SETTINGS.statsBlocks[0]] })
    const solve: Solve = { id: 'dnf', sessionId: 'session', time: 12345, penalty: 'DNF', scramble: 'R U', createdAt: 1 }
    const markup = renderToStaticMarkup(<StatsPanel solves={[solve]} times={[]} averages={[]} precision={3} />)
    expect(markup).toContain('data-state="missing" aria-label="best session single" disabled=""')
    expect(markup).toContain('class="cube-stat-value">—</span>')
  })
  it('keeps a two-column QuickStats grid with a two-row PB, minimum heights and neutral tiles', () => {
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-body\.module-type-stats \{ padding: 6px; background: var\(--timer-surface\); overflow: hidden; \}/)
    const grid = moduleStyles.match(/\.module-type-stats \.module-stats-grid,\s*\.customize-stats-preview\.cube-stats-grid \{([^}]+)\}/)?.[1]
    expect(grid).toContain('display: grid; flex: 1')
    expect(grid).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    expect(grid).toContain('grid-auto-flow: row; grid-auto-rows: max(44px, calc((100% - 12px) / 4))')
    expect(grid).toContain('align-content: start; width: 100%; height: 100%')
    expect(grid).not.toMatch(/grid-auto-rows:[^;]*1fr/)
    expect(grid).toContain('min-width: 0; min-height: 0; gap: 4px; overflow: auto')
    expect(grid).toContain('background: transparent; font-family: var(--font-sans)')
    const cell = moduleStyles.match(/:is\(\.module-stats-grid, \.customize-stats-preview\) \.cube-stat-cell \{([^}]+)\}/)?.[1]
    expect(cell).toContain('min-height: 44px; padding: 4px 6px; gap: 0')
    expect(cell).toContain('align-items: stretch; justify-content: flex-start')
    expect(cell).toContain('border: 0; border-radius: var(--radius-md)')
    expect(cell).toContain('background: color-mix(in srgb, var(--timer-ink) 3%, var(--timer-surface)); box-shadow: none')
    expect(cell).toContain('opacity: 1')
    expect(moduleStyles).toContain('.cube-stat-cell[data-featured=true] { grid-row: span 2; }')
    expect(moduleStyles).toContain('.cube-stat-cell:only-child { grid-column: 1 / -1; }')
    const label = moduleStyles.match(/:is\(\.module-stats-grid, \.customize-stats-preview\) \.cube-stat-label \{([^}]+)\}/)?.[1]
    expect(label).toContain('font-size: 14px; font-weight: 400; line-height: 1;')
    expect(label).toContain('overflow: hidden; white-space: nowrap; text-overflow: ellipsis')
    expect(label).toContain('color: var(--timer-muted); text-transform: none')
    const value = moduleStyles.match(/:is\(\.module-stats-grid, \.customize-stats-preview\) \.cube-stat-value \{([^}]+)\}/)?.[1]
    expect(value).toContain('display: flex; flex: 1; align-items: center; justify-content: center')
    expect(value).toContain('font-size: 22px; font-weight: 600; line-height: 1;')
    expect(value).toContain('color: var(--timer-ink); font-variant-numeric: tabular-nums')
    expect(moduleStyles).toContain('.cube-stat-cell[data-featured=true] .cube-stat-value { font-size: 32px; }')
    expect(moduleStyles).toContain('button.cube-stat-cell[data-state=missing]:hover .cube-stat-value { color: var(--timer-muted); }')
    expect(moduleStyles).not.toMatch(/\.cube-stat-cell:disabled[^{}]*\{[^}]*color:/)
    expect(moduleStyles).toContain('.cube-stat-cell:hover { background: var(--item-hover-bg); }')
    expect(moduleStyles).toContain('button.cube-stat-cell:hover:not(:disabled):not([data-state=missing]) .cube-stat-value { color: var(--timer-ink); }')
    const compact = moduleStyles.match(/@container \(max-width: 340px\) \{([^}]+\}[^}]+\})/)?.[1]
    expect(compact).toContain('font-size: 20px')
    expect(compact).toContain('font-size: 28px')
    expect(compact).not.toContain('grid-template-columns')
    expect(moduleStyles).not.toContain('stats-table')
    expect(moduleStyles).not.toContain('text-transform: capitalize')
    expect(moduleStyles).toContain('.customize-stats-preview .cube-stat-cell[aria-pressed=true]')
    expect(moduleStyles).toContain('@media (prefers-reduced-motion: reduce)')
    expect(moduleStyles).toContain('.customize-stats button:focus-visible')
    expect(moduleStyles).toMatch(/\.timer-module-slot \[data-slot='select-trigger'\]:focus-visible,\s*\.customize-stats \[data-slot='select-trigger'\]:focus-visible \{\s*outline: none;\s*box-shadow: none;\s*\}/)
    expect(moduleStyles).toContain('outline: 2px solid var(--focus-neutral)')
  })
  it('matches dropdown option typography and row sizing without changing shared selects', () => {
    const triggerRule = moduleStyles.match(/\.timer-module-toolbar \.navbar-dropdown-trigger \{([^}]+)\}/)?.[1]
    const buttonRule = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar > button \{([^}]+)\}/)?.[1]
    const shared = new URL('../../../../../packages/shared/src/', import.meta.url)
    const selectSource = readFileSync(new URL('components/ui/select.tsx', shared), 'utf8')
    const globalStyles = readFileSync(new URL('index.css', shared), 'utf8')
    expect(triggerRule).toMatch(/height:\s*auto\s*!important/)
    expect(triggerRule).toMatch(/font-size:\s*14px\s*!important/)
    expect(triggerRule).toMatch(/max-width:\s*min\(200px, 100%\)/)
    expect(buttonRule).toMatch(/min-height:\s*36px/)
    expect(buttonRule).toMatch(/font-size:\s*14px/)
    expect(buttonRule).toMatch(/line-height:\s*20px/)
    expect(buttonRule).toMatch(/font-weight:\s*400/)
    expect(selectSource).toMatch(/data-slot="select-item"[\s\S]*?text-sm/)
    expect(globalStyles).toMatch(/\[data-slot='select-item'\][^}]*min-height:\s*36px/)
  })
  it('keeps tab and panel borders neutral while retaining keyboard-only focus outlines', () => {
    const buttonRule = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar > button \{([^}]+)\}/)?.[1]
    const interactionRule = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar > button:not\(\.icon-action\):is\(:hover, :active, \[aria-expanded=true\]\):not\(:disabled\) \{([^}]+)\}/)?.[1]
    const iconRule = moduleStyles.match(/\.timer-module-toolbar > \.icon-action:hover:not\(:disabled\) \{([^}]+)\}/)?.[1]
    expect(buttonRule).toMatch(/border:\s*1px solid var\(--timer-border\)/)
    expect(buttonRule).toMatch(/box-shadow:\s*none/)
    expect(iconRule).toContain('color: var(--action-hover-fg)')
    expect(iconRule).not.toMatch(/background|border|ring|shadow/)
    expect(interactionRule).not.toMatch(/border|shadow/)
    expect(buttonRule).toMatch(/transition:\s*background-color 150ms ease/)
    expect(buttonRule).toMatch(/animation:\s*none/)
    expect(moduleStyles).not.toContain('.timer-module-toolbar button:hover:not(:disabled)')
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-toolbar > button:focus:not\(:focus-visible\) \{ outline: none; \}/)
    expect(buttonRule).toMatch(/background:\s*var\(--timer-bg\)/)
    expect(interactionRule).toContain('background: var(--item-hover-bg)')
    expect(interactionRule).toContain('color: var(--action-hover-fg)')
    expect(interactionRule).not.toContain('--timer-accent')
    expect(moduleStyles).toContain('outline: 2px solid var(--focus-neutral)')
    expect(moduleStyles).toMatch(/\.cube-desk \.cube-desk-panels:hover,[^}]*\.timer-module-slot:hover \{ border-color: var\(--timer-border\); \}/)
  })
  it.each([{ active: true, busy: false }, { active: false, busy: true }])('inerts lower panels when active=$active and busy=$busy', ({ active, busy }) => {
    const markup = renderToStaticMarkup(<TimerWorkspace active={active} busy={busy} widgets={{ ...widgets, timer: <div>Mounted timer</div>, scramble: <div>Scramble</div> }} />)
    expect(markup).toContain('class="cube-desk-panels" inert=""')
    expect(markup).toContain('Mounted timer')
    expect(markup.match(/role="combobox"[^>]*disabled=""/g)).toHaveLength(3)
  })
  it('retains the timer subtree and inerts panels in focus mode', () => {
    const markup = renderToStaticMarkup(<TimerWorkspace active={false} focused busy={false} widgets={{ ...widgets, timer: <div>Mounted timer</div>, scramble: <div>Scramble</div> }} />)
    expect(markup).toContain('Mounted timer')
    expect(markup).toContain('cube-desk-focused')
    expect(markup).toContain('class="cube-desk-panels" inert=""')
  })
})
