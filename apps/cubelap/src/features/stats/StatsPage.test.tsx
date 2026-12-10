// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import type { Session, Solve } from '@rubik/shared/lib/types'
import StatsPage, { DataTools } from './StatsPage'

const state = vi.hoisted(() => ({ sessions: [] as Session[], solves: {} as Record<string, Solve[]>, loading: false, blockedSession: null as string | null, releaseQuery: null as (() => void) | null }))
vi.mock('dexie-react-hooks', async () => {
  const { useEffect, useState } = await import('react')
  return { useLiveQuery: (query: () => unknown, deps: unknown[] = []) => {
    const [result, setResult] = useState<unknown>()
    useEffect(() => {
      let active = true
      if (!state.loading) void Promise.resolve(query()).then((value) => { if (active) setResult(value) })
      return () => { active = false }
    }, [...deps, state.sessions, state.solves, state.loading])
    return state.loading ? undefined : result
  } }
})
vi.mock('../../db/db', () => ({ db: {
  sessions: { orderBy: () => ({ toArray: () => state.sessions }) },
  solves: { where: () => ({ anyOf: (ids: string[]) => ({ sortBy: () => ids.flatMap((id) => state.solves[id] ?? []).sort((a, b) => a.createdAt - b.createdAt) }) }) },
}, solvesOfSession: (id: string) => state.blockedSession === id
  ? new Promise<Solve[]>((resolve) => { state.releaseQuery = () => resolve(state.solves[id] ?? []) })
  : state.solves[id] ?? [] }))
vi.mock('recharts', () => {
  const Wrapper = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  const Empty = () => null
  return { ResponsiveContainer: Wrapper, LineChart: Wrapper, BarChart: Wrapper, CartesianGrid: Empty, XAxis: Empty, YAxis: Empty, Tooltip: Empty, Line: Empty, Bar: Empty }
})
vi.mock('../../db/importExport', () => ({ downloadJson: vi.fn(), exportAll: vi.fn(async () => ({ version: 1 })), exportSessionCsTimer: vi.fn(), importFile: vi.fn(), solvesToCsv: vi.fn() }))

let container: HTMLDivElement
let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'timer' })
  state.loading = false
  state.blockedSession = null
  state.releaseQuery = null
  state.sessions = [{ id: 'timer', name: 'Timer practice', event: '333', createdAt: 0, order: 1 }, { id: 'other', name: 'Other event', event: '222', createdAt: 0, order: 2 }]
  state.solves = {
    timer: Array.from({ length: 120 }, (_, index) => ({ id: String(index), sessionId: 'timer', time: 10000 + index * 100, penalty: index === 0 ? 'DNF' : 'none', createdAt: new Date(2026, 10, 30, 10, index).getTime(), scramble: 'R U R\'', comment: index === 119 ? 'Last solve note' : undefined })),
    other: [{ id: 'other-solve', sessionId: 'other', time: 5000, penalty: '+2', createdAt: Date.now(), scramble: 'F R' }],
  }
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.clearAllMocks()
  localStorage.clear()
})
async function render(node: ReactNode = <StatsPage />) {
  state.solves = { ...state.solves }
  await act(async () => root.render(node))
}
async function click(text: string) {
  const button = [...container.querySelectorAll('button')].find((item) => item.textContent === text)
  expect(button).toBeDefined()
  await act(async () => button!.click())
}

describe('standalone statistics dashboard', () => {
  it('changes only local stats session, never the Timer setting, and labels events', async () => {
    await render()
    const select = container.querySelector<HTMLSelectElement>('[aria-label="Statistics session"]')!
    expect(select.textContent).toContain('3x3x3')
    const original = useSettings.getState().currentSessionId
    await act(async () => { select.value = 'other'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(useSettings.getState().currentSessionId).toBe(original)
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('1 / 1')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('7.00')
    expect(container.querySelector('.stats-backup')?.textContent).toContain('Exports below are not filtered')
    expect(container.querySelectorAll('.stats-solve')).toHaveLength(1)
  })
  it('combines only matching events and keeps interleaved rolling windows inside their session', async () => {
    state.sessions.push({ ...state.sessions[0], id: 'same', name: 'Second practice' })
    const sample = state.solves.timer[1]
    const solve = (sessionId: string, createdAt: number, time: number) => ({ ...sample, id: `${sessionId}-${createdAt}`, sessionId, createdAt, time })
    state.solves.timer = [solve('timer', 1, 10000), solve('timer', 3, 11000), solve('timer', 5, 12000)]
    state.solves.same = [solve('same', 2, 20000), solve('same', 6, 21000)]
    await render()
    const select = container.querySelector<HTMLSelectElement>('[aria-label="Combine statistics by event"]')!
    await act(async () => { select.value = '333'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('5 / 5')
    expect(container.textContent).toContain('rolling windows never use solves from different sessions')
    const [mo3, ao5] = container.querySelectorAll('.stats-averages tbody tr')
    expect(mo3.textContent).toContain('1 windows')
    expect(mo3.querySelectorAll('td')[0].querySelector('button')).toBeNull()
    expect(ao5.textContent).toContain('3/5 solves in one session')
    await act(async () => mo3.querySelector<HTMLButtonElement>('.stats-value-button')!.click())
    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.textContent).toContain('Timer practice · #1–4')
    expect(dialog?.textContent).toContain('11.00')
    expect(dialog?.textContent).not.toContain('20.00')
    expect(useSettings.getState().currentSessionId).toBe('timer')
  })
  it('hides retained solves while the next session query is pending', async () => {
    await render()
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('119 / 120')
    state.blockedSession = 'other'
    const select = container.querySelector<HTMLSelectElement>('[aria-label="Statistics session"]')!
    await act(async () => { select.value = 'other'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(container.querySelector('.stats-context')?.textContent).toContain('Other event')
    expect(container.textContent).toContain('Loading your practice history')
    expect(container.querySelector('.stats-kpis')).toBeNull()
    expect(container.querySelector('.stats-solve')).toBeNull()
    expect(state.releaseQuery).not.toBeNull()
    await act(async () => state.releaseQuery!())
    expect(container.textContent).not.toContain('Loading your practice history')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('1 / 1')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('7.00')
  })
  it.each(['Last 7 days', 'Last 30 days'])('includes a live-added solve before the next minute tick in %s', async (scope) => {
    vi.useFakeTimers()
    const start = new Date(2026, 10, 30, 14).getTime()
    vi.setSystemTime(start)
    state.solves.timer = [{ ...state.solves.other[0], id: 'initial', sessionId: 'timer', createdAt: start - 1000 }]
    await render()
    await click(scope)
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('1 / 1')
    vi.setSystemTime(start + 10000)
    state.solves.timer = [...state.solves.timer, { ...state.solves.timer[0], id: 'new', createdAt: Date.now(), time: 3000, penalty: 'none' }]
    await render()
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('2 / 2')
    expect(container.querySelectorAll('.stats-solve')).toHaveLength(2)
  })
  it.each(['insert', 'delete', 'penalty', 'time'])('closes average detail after a live %s update', async (change) => {
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.stats-value-button')!.click())
    expect(document.body.textContent).toContain('Mean of all three results.')
    const solves = state.solves.timer
    state.solves.timer = change === 'insert' ? [...solves, { ...solves[0], id: 'new', penalty: 'none' }]
      : change === 'delete' ? solves.slice(1)
      : solves.map((solve, index) => index === solves.length - 1 ? { ...solve, ...(change === 'penalty' ? { penalty: '+2' as const } : { time: 1000 }) } : solve)
    await render()
    expect(document.body.textContent).not.toContain('Mean of all three results.')
  })
  it('closes average detail when a calendar window expires on the minute tick', async () => {
    vi.useFakeTimers()
    const start = new Date(2026, 10, 30, 23, 59, 30).getTime()
    vi.setSystemTime(start)
    state.solves.timer = Array.from({ length: 3 }, (_, index) => ({ ...state.solves.other[0], id: String(index), sessionId: 'timer', penalty: 'none', createdAt: new Date(2026, 10, 24, 12, index).getTime() }))
    await render()
    await click('Last 7 days')
    await act(async () => container.querySelector<HTMLButtonElement>('.stats-value-button')!.click())
    expect(document.body.textContent).toContain('Mean of all three results.')
    await act(async () => vi.advanceTimersByTime(60000))
    expect(document.body.textContent).not.toContain('Mean of all three results.')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('0 / 0')
  })
  it('applies a common scope to KPI, averages, progress, activity, PBs and solve explorer', async () => {
    await render()
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('119 / 120')
    await click('Last 100')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('100 / 100')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('12.00')
    expect(container.querySelector('.stats-data-disclosure summary')?.textContent).toContain('(100)')
    const averageRows = [...container.querySelectorAll('.stats-averages tbody tr')]
    expect(averageRows[1].textContent).toContain('96 windows')
    expect(averageRows.at(-1)?.textContent).toContain('100/1000 solves')
    expect(container.querySelector('.stats-solve-no')?.textContent).toBe('#100')
    expect(container.querySelector('.stats-solve-list')?.textContent).toContain('Last solve note')
    expect(container.querySelector('.stats-pagination')?.textContent).toContain('of 100')
    expect(useSettings.getState().currentSessionId).toBe('timer')
    expect(state.solves.timer).toHaveLength(120)
    const milestoneTable = [...container.querySelectorAll('table')].find((table) => table.caption?.textContent?.includes('personal bests'))!
    expect(milestoneTable.textContent).toContain('12.00')
    expect(milestoneTable.textContent).not.toContain('#120')
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Older solves"]')!.click())
    expect(container.querySelector('.stats-solve-no')?.textContent).toBe('#85')
  })
  it('opens the shared average detail and toggles series accessibly', async () => {
    await render()
    await click('ao100')
    expect([...container.querySelectorAll('button')].find((item) => item.textContent === 'ao100')?.getAttribute('aria-pressed')).toBe('true')
    const averageButton = container.querySelector<HTMLButtonElement>('.stats-value-button')!
    await act(async () => averageButton.click())
    expect(document.body.textContent).toContain('Mean of all three results.')
  })
  it('offers a CubeLap backup and keeps DataTools usable from Settings', async () => {
    const { downloadJson, exportAll } = await import('../../db/importExport')
    await render(<DataTools sessionId="timer" sessionName="Timer practice" />)
    expect(container.textContent).toContain('Export session (CSV)')
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Import mode"]')?.value).toBe('merge')
    expect(container.textContent).toContain('Import file (CubeLap, legacy All in Rubik, or csTimer)')
    await click('Back up CubeLap (JSON)')
    expect(exportAll).toHaveBeenCalledOnce()
    expect(downloadJson).toHaveBeenCalledWith({ version: 1 }, expect.stringMatching(/^cubelap-backup-\d{4}-\d{2}-\d{2}\.json$/))
    expect(useSettings.getState().currentSessionId).toBe('timer')
  })
  it('renders intentional loading, no sessions, empty and all DNF states', async () => {
    state.loading = true
    await render()
    expect(container.textContent).toContain('Loading your practice history')
    state.loading = false
    state.sessions = []
    await render()
    expect(container.textContent).toContain('A fresh start')
    state.sessions = [{ id: 'timer', name: 'Timer', event: '333', createdAt: 0, order: 1 }]
    state.solves.timer = []
    await render()
    expect(container.textContent).toContain('Your story starts with a solve')
    state.solves.timer = [{ id: 'dnf', sessionId: 'timer', time: 10000, penalty: 'DNF', createdAt: Date.now(), scramble: '' }]
    await render()
    expect(container.textContent).toContain('All attempts in this scope are DNF')
    expect(container.querySelector('.stats-kpis')?.textContent).toContain('0 / 1')
  })
})
