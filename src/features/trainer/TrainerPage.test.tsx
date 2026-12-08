// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TrainerPage from './TrainerPage'
import { casesOfSet } from '../../data/algs'

const mocks = vi.hoisted(() => ({
  add: vi.fn(async (_result: unknown) => 'saved'),
  phase: 'idle',
  finish: (_time: number) => {},
  enabled: false,
}))
vi.mock('../../db/db', () => ({ db: { trainerResults: { add: mocks.add } }, uid: () => 'attempt-id' }))
vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => [] }))
vi.mock('../learn/shared', () => ({ useAlgProgressMap: () => new Map(), AlgText: ({ alg }: { alg: string }) => <code>{alg}</code> }))
vi.mock('../learn/FormulaDiagram', () => ({ FormulaDiagram: () => null }))
vi.mock('../../store/settings', () => ({ useSettings: () => ({ holdTime: 300, precision: 2 }) }))
vi.mock('../../components/Modal', () => ({ useModalCount: () => false }))
vi.mock('../timer/TimerDisplay', () => ({ TimerDisplay: () => null }))
vi.mock('../timer/useTimer', () => ({ useTimer: (opts: { enabled: boolean; onFinish: (time: number) => void }) => {
  mocks.finish = opts.onFinish
  mocks.enabled = opts.enabled
  return { phase: mocks.phase, elapsed: 0, cancel: vi.fn(), press: vi.fn(), release: vi.fn() }
} }))

let root: Root
let container: HTMLDivElement
const focus = casesOfSet('oll')[0]!
const button = (label: string) => [...container.querySelectorAll('button')].find((b) => b.textContent === label)!
const click = async (target: HTMLElement) => { await act(async () => target.click()) }
async function render(path = `/trainer?case=${focus.id}`) {
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><TrainerPage /></MemoryRouter>))
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  vi.clearAllMocks()
  mocks.phase = 'idle'
  mocks.enabled = false
  mocks.add.mockResolvedValue('saved')
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Trainer catalog and sessions', () => {
  it('puts the dropdown filters and Train action in the Timer-style header', async () => {
    await render('/trainer')
    const header = container.querySelector('header.timer-page-header')!
    expect(header.querySelector('h1')).toBeNull()
    expect([...header.querySelectorAll('[role="combobox"]')].map((control) => control.getAttribute('aria-label')))
      .toEqual(['Algorithm set', 'Case group', 'Learning status'])
    expect(header.contains(button('Train'))).toBe(true)
  })

  it('opens one case from its card and returns to the catalog', async () => {
    await render('/trainer')
    expect(container.querySelector('[aria-label="Timer"]')).toBeNull()
    expect(mocks.enabled).toBe(false)
    await click(container.querySelector<HTMLButtonElement>(`[aria-label="Train ${focus.name}"]`)!)
    expect(container.querySelector('[aria-label="Current case"] h2')?.textContent).toBe(focus.name)
    expect(button('Next case').disabled).toBe(true)
    expect(mocks.enabled).toBe(true)
    await click(button('Close'))
    expect(container.querySelector('[aria-label="Training cases"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Timer"]')).toBeNull()
  })

  it('advances to a different case after a successful attempt in a set', async () => {
    await render('/trainer')
    await click(button('Train'))
    const currentName = () => container.querySelector('[aria-label="Current case"] h2')?.textContent
    const first = currentName()
    await act(async () => mocks.finish(1250))
    expect(mocks.enabled).toBe(false)
    expect(container.querySelector('[aria-label="History"]')?.textContent).toContain('1.25')
    await act(async () => { await vi.advanceTimersByTimeAsync(250) })
    expect(currentName()).not.toBe(first)
    expect(mocks.enabled).toBe(true)
  })
})

describe('Trainer attempt integrity', () => {
  it.each(['holding', 'ready', 'running'])('locks Next case and Close during %s', async (phase) => {
    await render('/trainer')
    await click(button('Train'))
    expect(button('Next case').disabled).toBe(false)
    mocks.phase = phase
    await render('/trainer')
    expect(button('Next case').disabled).toBe(true)
    expect(button('Close').disabled).toBe(true)
  })

  it('opens a deep-linked case and retries the same failed write without duplicating it', async () => {
    await render()
    expect(container.querySelector('[aria-label="Current case"] h2')?.textContent).toBe(focus.name)
    expect(container.textContent).toContain('Moves and solve correctness are not verified')
    mocks.add.mockRejectedValueOnce(new Error('quota'))
    await act(async () => mocks.finish(1250))
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Could not save')
    expect(button('Close').disabled).toBe(true)
    expect(mocks.enabled).toBe(false)
    await act(async () => mocks.finish(1250))
    expect(mocks.add).toHaveBeenCalledTimes(1)
    await click(button('Retry save'))
    expect(mocks.add).toHaveBeenCalledTimes(2)
    expect(mocks.add.mock.calls[1]![0]).toEqual(mocks.add.mock.calls[0]![0])
    expect(mocks.add.mock.calls[0]![0]).toMatchObject({ caseId: focus.id, time: 1250, mode: 'timed' })
    expect(container.querySelector('[role="alert"]')).toBeNull()
    await click(button('Close'))
    expect(container.querySelector('[aria-label="Training cases"]')).not.toBeNull()
  })

  it('locks controls and rejects duplicate finishes while a write is pending', async () => {
    let resolve!: (value: string) => void
    mocks.add.mockImplementationOnce(() => new Promise<string>((done) => { resolve = done }))
    await render()
    await act(async () => mocks.finish(900))
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Saving')
    expect(button('Close').disabled).toBe(true)
    await act(async () => mocks.finish(900))
    expect(mocks.add).toHaveBeenCalledTimes(1)
    await act(async () => resolve('saved'))
    expect(container.querySelector('[role="status"]')).toBeNull()
  })
})
