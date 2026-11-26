/// <reference types="node" />
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import { readFileSync } from 'node:fs'
const moduleStyles = readFileSync(new URL('./timerModules.css', import.meta.url), 'utf8')
vi.mock('../../store/settings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../store/settings')>()
  return { ...actual, useSettings: Object.assign((selector = (state: ReturnType<typeof actual.useSettings.getState>) => state) => selector(actual.useSettings.getState()), actual.useSettings) }
})
vi.mock('./useCurrentSession', () => ({ useCurrentSession: () => ({ solves: [], times: [], session: { event: '333' } }) }))
import { ChartModule, LastSolveModule, TimerModules } from './TimerModules'
import { StatsPanel } from './StatsPanel'
import type { Solve } from '../../lib/types'
import { TimerWorkspace } from './TimerWorkspace'
const widgets = { history: <div>History content</div>, preview: <div>Preview content</div>, stats: <div>Stats content</div> }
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
    expect(globalStyles).toMatch(/\.cube-desk-panels \{[^}]*border-radius:\s*8px/)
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
  it('explains all-DNF charts and labels populated charts with their units', () => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: 'DNF', scramble: 'R U', createdAt: Date.now() }
    expect(renderToStaticMarkup(<ChartModule type="time-graph" solves={[solve]} precision={2} />)).toContain('all DNF')
    const markup = renderToStaticMarkup(<ChartModule type="time-distribution" solves={[{ ...solve, penalty: 'none' }]} precision={2} />)
    expect(markup).toContain('aria-label="Time Distribution"')
    expect(markup).toContain('Solves / time range')
    expect(markup).toContain('<figcaption')
  })
  it('separates latest time, metadata and explicit penalty state', () => {
    const solve: Solve = { id: '1', sessionId: 'session', time: 12340, penalty: '+2', scramble: 'R U', createdAt: 1700000000000 }
    const markup = renderToStaticMarkup(<LastSolveModule solves={[solve]} precision={2} event="333" />)
    expect(markup).toContain('Solve #1')
    expect(markup).toContain('dateTime=')
    expect(markup).toContain('View details')
    expect(markup).toContain('aria-pressed="true">+2')
    expect(markup).toContain('R U')
  })
  it('keeps accessible stat names with one compact, distinguishable metric label', () => {
    const markup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[5, 12]} precision={2} />)
    expect(markup).toContain('aria-label="best session single"')
    expect(markup).toContain('class="cube-stat-label">best Single')
    expect(markup).not.toContain('module-stat-context')
    expect(markup).not.toContain('grid-template-rows:repeat')
    useSettings.setState({ statsBlocks: [{ ...DEFAULT_SETTINGS.statsBlocks[0], session: false, sortBy: 'worst' }] })
    const eventMarkup = renderToStaticMarkup(<StatsPanel solves={[]} times={[]} averages={[5, 12]} precision={2} />)
    expect(eventMarkup).toContain('aria-label="worst event single"')
    expect(eventMarkup).toContain('class="cube-stat-label">worst Single · event')
  })
  it('matches dropdown option typography and row sizing without changing shared selects', () => {
    const triggerRule = moduleStyles.match(/\.timer-module-toolbar \.navbar-dropdown-trigger \{([^}]+)\}/)?.[1]
    const buttonRule = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar > button \{([^}]+)\}/)?.[1]
    const selectSource = readFileSync(new URL('../../components/ui/select.tsx', import.meta.url), 'utf8')
    const globalStyles = readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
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
    const interactionRule = moduleStyles.match(/\.timer-module-slot > \.timer-module-toolbar > button:is\(:hover, :focus, :focus-visible, :active, \[aria-expanded=true\]\) \{([^}]+)\}/)?.[1]
    for (const rule of [buttonRule, interactionRule]) {
      expect(rule).toMatch(/border:\s*1px solid var\(--timer-border\)/)
      expect(rule).toMatch(/box-shadow:\s*none/)
    }
    expect(buttonRule).toMatch(/transition:\s*none/)
    expect(buttonRule).toMatch(/animation:\s*none/)
    expect(moduleStyles).not.toContain('.timer-module-toolbar button:hover:not(:disabled)')
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-toolbar > button:focus:not\(:focus-visible\) \{ outline: none; \}/)
    expect(buttonRule).toMatch(/background:\s*var\(--timer-surface\)/)
    expect(interactionRule).toMatch(/background:\s*color-mix\(in srgb, var\(--timer-ink\) 5%, var\(--timer-surface\)\)/)
    expect(interactionRule).toMatch(/color:\s*var\(--timer-ink\)/)
    expect(interactionRule).not.toContain('--timer-accent')
    expect(moduleStyles).toMatch(/\.timer-module-slot > \.timer-module-toolbar > button:focus-visible \{[^}]*outline:\s*2px solid var\(--timer-ink\);[^}]*outline-offset:\s*-2px/)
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
