// @vitest-environment happy-dom
import { act, useImperativeHandle } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TrainerPage from './TrainerPage'
import { casesOfSet } from '../../data/algs'

const mocks = vi.hoisted(() => ({
  add: vi.fn(async (_result: unknown) => 'saved'),
  phase: 'idle',
  finish: (_time: number) => {},
  ready: () => Promise.resolve(),
  cancel: vi.fn(),
}))
vi.mock('../../db/db', () => ({ db: { trainerResults: { add: mocks.add } }, uid: () => 'attempt-id' }))
vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => [] }))
vi.mock('../learn/shared', () => ({ useAlgProgressMap: () => new Map(), AlgText: () => null }))
vi.mock('../../store/settings', () => ({ useSettings: () => ({ holdTime: 300, precision: 2 }) }))
vi.mock('../../components/Modal', () => ({ useModalCount: () => false }))
vi.mock('../timer/TimerDisplay', () => ({ TimerDisplay: () => null }))
vi.mock('../timer/useTimer', () => ({ useTimer: (opts: { onFinish: (time: number) => void }) => {
  mocks.finish = opts.onFinish
  return { phase: mocks.phase, elapsed: 0, cancel: mocks.cancel, press: vi.fn(), release: vi.fn() }
} }))
vi.mock('../../components/cube/TwistyCube', () => ({ TwistyCube: ({ ref }: { ref: React.Ref<unknown> }) => {
  useImperativeHandle(ref, () => {
    const player = document.createElement('div')
    player.innerHTML = '<svg></svg>'
    return { player: Object.assign(player, { experimentalModel: { legacyPosition: { get: () => mocks.ready() } } }) }
  }, [])
  return <div>Cube prompt</div>
} }))
let root: Root
let container: HTMLDivElement
const focus = casesOfSet('oll')[0]!
const button = (label: string) => [...container.querySelectorAll('button')].find((b) => b.textContent === label)!
async function render() {
  await act(async () => root.render(<MemoryRouter initialEntries={[`/trainer?case=${focus.id}`]}><TrainerPage /></MemoryRouter>))
}
async function tick(ms: number) { await act(async () => { await vi.advanceTimersByTimeAsync(ms) }) }
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  vi.clearAllMocks()
  mocks.phase = 'idle'
  mocks.ready = () => Promise.resolve()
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

describe('Trainer attempt integrity', () => {
  it.each(['holding', 'ready', 'running'])('locks case and mode changes during %s', async (phase) => {
    await render()
    mocks.phase = phase
    await render()
    expect(button('Next case').disabled).toBe(true)
    expect(button('Recognition').disabled).toBe(true)
    expect(container.querySelector<HTMLButtonElement>('[aria-label="Clear case filter"]')!.disabled).toBe(true)
    expect(container.textContent).toContain('Moves and solve correctness are not verified')
  })
  it('keeps a failed attempt, blocks duplicates and retries the same record before advancing', async () => {
    await render()
    mocks.phase = 'running'
    await render()
    mocks.add.mockRejectedValueOnce(new Error('quota'))
    await act(async () => mocks.finish(1250))
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Could not save')
    expect(button('Next case').disabled).toBe(true)
    await act(async () => mocks.finish(1250))
    expect(mocks.add).toHaveBeenCalledTimes(1)
    await act(async () => button('Retry save').click())
    expect(mocks.add).toHaveBeenCalledTimes(2)
    expect(mocks.add.mock.calls[1]![0]).toEqual(mocks.add.mock.calls[0]![0])
    expect(mocks.add.mock.calls[0]![0]).toMatchObject({ caseId: focus.id, time: 1250, mode: 'timed' })
    expect(container.querySelector('[role="alert"]')).toBeNull()
  })
  it('locks controls and rejects duplicate finishes while a write is pending', async () => {
    let resolve!: (value: string) => void
    mocks.add.mockImplementationOnce(() => new Promise<string>((done) => { resolve = done }))
    await render()
    await act(async () => mocks.finish(900))
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Saving')
    expect(button('Next case').disabled).toBe(true)
    expect(button('Recognition').disabled).toBe(true)
    await act(async () => mocks.finish(900))
    expect(mocks.add).toHaveBeenCalledTimes(1)
    await act(async () => resolve('saved'))
    expect(container.querySelector('[role="status"]')).toBeNull()
  })
  it('starts recognition latency only after the prompt resolves and saves actual response time once', async () => {
    let ready!: () => void
    mocks.ready = () => new Promise<void>((resolve) => { ready = resolve })
    await render()
    await act(async () => button('Recognition').click())
    const choice = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(focus.name))!
    expect(choice.disabled).toBe(true)
    await tick(5000)
    await act(async () => ready())
    await tick(100)
    const now = vi.spyOn(performance, 'now')
    const started = performance.now()
    now.mockReturnValue(started + 275)
    await act(async () => choice.click())
    expect(mocks.add).toHaveBeenCalledTimes(1)
    expect(mocks.add.mock.calls[0]![0]).toMatchObject({ mode: 'recognition', correct: true })
    const result = mocks.add.mock.calls[0]![0] as { time: number }
    expect(result.time).toBeGreaterThanOrEqual(275)
    expect(result.time).toBeLessThan(500)
    await act(async () => choice.click())
    expect(mocks.add).toHaveBeenCalledTimes(1)
    now.mockRestore()
  })
})
