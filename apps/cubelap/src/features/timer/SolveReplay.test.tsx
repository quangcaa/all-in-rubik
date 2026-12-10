// @vitest-environment happy-dom
import { act, useImperativeHandle, type Ref } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { TwistyCubeHandle } from '@rubik/shared/components/cube/TwistyCube'
import type { Solve } from '@rubik/shared/lib/types'
import { SolveReplay } from './SolveReplay'

const { addMove } = vi.hoisted(() => ({ addMove: vi.fn() }))
vi.mock('@rubik/shared/components/cube/TwistyCube', () => ({
  TwistyCube: ({ setupAlg, ref }: { setupAlg: string; ref: Ref<TwistyCubeHandle> }) => {
    useImperativeHandle(ref, () => ({ addMove, player: null, play() {}, pause() {}, jumpToStart() {}, jumpToEnd() {} }))
    return <div data-scramble={setupAlg} />
  },
}))

const solve: Solve = { id: '1', sessionId: '1', penalty: '+2', createdAt: 0, scramble: 'U', moves: 'U U2', moveTimes: [0, 500], time: 500 }
let root: Root
let host: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('shows skips, move checkpoints, and the raw move-log total in replay', async () => {
  await act(async () => root.render(<SolveReplay event="333" solve={solve} />))
  await act(async () => vi.dynamicImportSettled())
  expect(host.textContent).toContain('Auto (D)')
  expect(host.textContent).toContain('Already done')
  expect(host.textContent).toContain('Through move 2')
  expect(host.textContent).toContain('Move-log total: 0.50 · First to last recorded move, before penalties')
  expect(host.querySelector('[data-scramble="U"]')).not.toBeNull()
})

it('keeps replay available after a scramble mismatch and cancels queued moves on stop', async () => {
  await act(async () => root.render(<SolveReplay event="333" solve={{ ...solve, scramble: 'R' }} />))
  await act(async () => vi.dynamicImportSettled())
  expect(host.textContent).toContain('The moves do not solve this scramble.')
  vi.useFakeTimers()
  const button = host.querySelector('button')!
  expect(button.textContent).toBe('Replay')
  await act(async () => button.click())
  expect(button.textContent).toBe('Stop')
  await act(async () => button.click())
  await act(async () => vi.advanceTimersByTime(1000))
  expect(addMove).not.toHaveBeenCalled()
  await act(async () => button.click())
  await act(async () => vi.advanceTimersByTime(200))
  expect(addMove.mock.calls).toEqual([['U']])
  await act(async () => vi.advanceTimersByTime(400))
  expect(addMove.mock.calls).toEqual([['U'], ['U2']])
})

it('does not analyze non-3×3 replays', async () => {
  await act(async () => root.render(<SolveReplay event="222" solve={solve} />))
  expect(host.querySelector('[aria-label="CFOP analysis"]')).toBeNull()
  expect(host.querySelector('button')?.textContent).toBe('Replay')
})
