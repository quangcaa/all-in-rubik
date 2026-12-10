// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TrainerPage from './TrainerPage'
import { saveAlgProgress } from './algProgress'
import { db, readTrainerCatalog, writeTrainerCatalog } from '../../db/db'
import { OLL_CASES } from '@rubik/shared/data/algs/oll'

vi.mock('@rubik/shared/data/algs', () => { throw new Error('CubeLap Trainer must not load the CubeLore catalog') })

const mocks = vi.hoisted(() => ({
  add: vi.fn(async (_result: unknown) => 'saved'),
  phase: 'idle',
  finish: (_time: number) => {},
  enabled: false,
}))
vi.mock('../../db/db', async (importOriginal) => ({ ...await importOriginal<typeof import('../../db/db')>(), uid: () => 'attempt-id' }))
vi.mock('@rubik/shared/formula/FormulaDiagram', async (importOriginal) => ({
  ...await importOriginal<typeof import('@rubik/shared/formula/FormulaDiagram')>(),
  FormulaDiagram: () => null,
}))
vi.mock('../../store/settings', () => ({ useSettings: () => ({ holdTime: 300, precision: 2 }) }))
vi.mock('@rubik/shared/components/Modal', () => ({ useModalCount: () => false, Modal: ({ children }: { children: ReactNode }) => <div role="dialog">{children}</div> }))
vi.mock('../timer/TimerDisplay', () => ({ TimerDisplay: () => null }))
vi.mock('../timer/useTimer', () => ({ useTimer: (opts: { enabled: boolean; onFinish: (time: number) => void }) => {
  mocks.finish = opts.onFinish
  mocks.enabled = opts.enabled
  return { phase: mocks.phase, elapsed: 0, cancel: vi.fn(), press: vi.fn(), release: vi.fn() }
} }))

let root: Root
let container: HTMLDivElement
const focus = OLL_CASES[0]!
const button = (label: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!
const labeled = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
const click = async (target: HTMLElement) => { await act(async () => target.click()) }
const waitForView = (assertion: () => void) => vi.waitFor(async () => {
  await act(async () => {})
  assertion()
})
const trainItem = (label: string) => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent === label)!
async function openTrainMenu() {
  await act(async () => button('Train').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })))
}
async function trainAll() {
  await openTrainMenu()
  await click(trainItem('Train All'))
}
async function render(path = `/trainer?case=${focus.id}`) {
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><TrainerPage /></MemoryRouter>))
}
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await db.open()
  vi.spyOn(db.trainerResults, 'add').mockImplementation((result) => Dexie.Promise.resolve(mocks.add(result)))
  mocks.add.mockReset()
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
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  await db.delete()
})

describe('Trainer catalog and sessions', () => {
  it('shows the CubeDesk-style controls without a clear-history action even when attempts exist', async () => {
    await db.trainerResults.put({ id: 'previous', caseId: focus.id, time: 900, createdAt: 1, mode: 'timed' })
    await render('/trainer')
    const header = container.querySelector('header.timer-page-header')!
    expect(header.querySelector('h1')?.textContent).toBe('Trainer')
    expect([...header.querySelectorAll('[role="combobox"]')].map((control) => control.getAttribute('aria-label')))
      .toEqual(['Algorithm set', 'Case group', 'Learning status'])
    expect(header.contains(button('Train'))).toBe(true)
    expect(header.contains(button('Create New'))).toBe(true)
    expect(header.querySelector('.trainer-progress')).not.toBeNull()
    expect(container.textContent).not.toContain('Clear trainer history')
  })

  it('persists list mode and favorites and trains the selected favorite', async () => {
    await render('/trainer')
    await waitForView(() => expect(labeled(`Favorite ${focus.name}`).disabled).toBe(false))
    await click(labeled('List view'))
    await click(labeled(`Favorite ${focus.name}`))
    const expectSavedCatalog = () => {
      expect(container.querySelector('[aria-label="Training cases"]')?.getAttribute('data-view')).toBe('list')
      expect(labeled(`Favorite ${focus.name}`).getAttribute('aria-pressed')).toBe('true')
    }
    await waitForView(expectSavedCatalog)
    await act(async () => root.unmount())
    root = createRoot(container)
    await render('/trainer')
    await waitForView(expectSavedCatalog)
    await click(labeled('Show favorites only'))
    expect(container.querySelectorAll('.trainer-case')).toHaveLength(1)
    await openTrainMenu()
    expect(trainItem('Train Learning').hasAttribute('data-disabled')).toBe(true)
    await click(trainItem('Train Favorites'))
    expect(container.querySelector('[aria-label="Current case"] h2')?.textContent).toBe(focus.name)
    expect(button('Next case').disabled).toBe(true)
  })

  it('refreshes layout and favorites when another writer replaces the catalog', async () => {
    await render('/trainer')
    await waitForView(() => expect(labeled(`Favorite ${focus.name}`).disabled).toBe(false))
    await act(async () => { await writeTrainerCatalog({ view: 'list', favorites: [focus.id], custom: [] }) })
    await waitForView(() => {
      expect(labeled('List view').getAttribute('aria-pressed')).toBe('true')
      expect(labeled(`Favorite ${focus.name}`).getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('reports set-level progress and only includes learning cases in Train Learning', async () => {
    const learned = OLL_CASES[1]!
    await db.algProgress.put({ caseId: learned.id, chosenAlg: 0, status: 'learned' })
    await render('/trainer')
    await waitForView(() => expect(container.querySelector('.trainer-progress')?.getAttribute('aria-label')).toContain('1 learned, 0 learning'))
    await act(async () => { await saveAlgProgress(focus.id, { status: 'learning' }) })
    expect(await db.algProgress.get(focus.id)).toMatchObject({ caseId: focus.id, chosenAlg: 0, status: 'learning' })
    await waitForView(() => expect(container.querySelector('.trainer-progress')?.getAttribute('aria-label')).toContain('1 learned, 1 learning'))
    await openTrainMenu()
    await click(trainItem('Train Learning'))
    expect(container.querySelector('[aria-label="Current case"] h2')?.textContent).toBe(focus.name)
    expect(button('Next case').disabled).toBe(true)
  })

  it.each(['ortegaoll-sune', 'advancedf2l-af2l-1'])('does not start its CFOP session for the expanded catalog case %s', async (id) => {
    await render(`/trainer?case=${id}`)
    expect(container.querySelector('[aria-label="Training cases"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Current case"]')).toBeNull()
    expect(mocks.enabled).toBe(false)
  })

  it('creates a custom case with an inverse setup and saves timed attempts under its own id', async () => {
    await render('/trainer')
    await click(button('Create New'))
    const [name, solution] = container.querySelectorAll<HTMLInputElement>('form input')
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setValue.call(name, 'Custom practice'); name.dispatchEvent(new Event('input', { bubbles: true }))
      setValue.call(solution, 'R U'); solution.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await click(button('Save case'))
    await waitForView(() => expect(labeled('Train Custom practice')).not.toBeNull())
    expect((await readTrainerCatalog()).custom[0]?.puzzle).toBe('3x3')
    await click(labeled('Train Custom practice'))
    expect(container.querySelector('[aria-label="Current case"]')?.textContent).toContain("U' R'")
    expect(container.querySelector('[aria-label="Algorithm"] a')).toBeNull()
    await act(async () => mocks.finish(900))
    expect(mocks.add.mock.calls[0]![0]).toMatchObject({ caseId: 'trainer-custom-attempt-id', time: 900 })
    expect(container.querySelector('[aria-label="History"]')?.textContent).toContain('Custom practice')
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
    await trainAll()
    const currentName = () => container.querySelector('[aria-label="Current case"] h2')?.textContent
    const first = currentName()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await act(async () => mocks.finish(1250))
    expect(mocks.enabled).toBe(false)
    expect(container.querySelector('[aria-label="History"]')?.textContent).toContain('1.25')
    await act(async () => { await vi.advanceTimersByTimeAsync(250) })
    expect(currentName()).not.toBe(first)
    expect(mocks.enabled).toBe(true)
  })
})

describe('Trainer attempt integrity', () => {
  it('links a built-in case to Details on CubeLore', async () => {
    vi.stubEnv('VITE_CUBELORE_URL', 'https://lore.example/')
    await render()
    const details = container.querySelector('[aria-label="Algorithm"] a')
    expect(details?.textContent).toBe('Details')
    expect(details?.getAttribute('href')).toBe(`https://lore.example/learn/${focus.set}/${focus.id}`)
  })

  it.each(['holding', 'ready', 'running'])('locks Next case and Close during %s', async (phase) => {
    await render('/trainer')
    await trainAll()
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
