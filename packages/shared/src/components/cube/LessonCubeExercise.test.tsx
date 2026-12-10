// @vitest-environment happy-dom
import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, expect, it, vi } from 'vitest'
import { cube3x3x3 } from 'cubing/puzzles'
import { LessonCubeExercise } from './LessonCubeExercise'

vi.mock('./TwistyCube', () => ({ TwistyCube: () => <div data-testid="cube-preview" /> }))
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
const host = document.createElement('div')
document.body.append(host)
const root = createRoot(host)
afterEach(async () => { await act(async () => root.render(null)); vi.restoreAllMocks() })
afterAll(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

async function ready() {
  await act(async () => { await vi.waitFor(() => expect(host.querySelector('[aria-label="Xoay R"]')).not.toBeNull()) })
}
async function click(label: string) {
  await act(async () => { (host.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement).click() })
}

it('uses the real engine and not the renderer; notifies once until reset', async () => {
  const onSolved = vi.fn()
  await act(async () => root.render(<StrictMode><LessonCubeExercise onSolved={onSolved} /></StrictMode>))
  await ready()
  expect(onSolved).not.toHaveBeenCalled()
  for (const move of ['U', 'U', 'U', 'R', 'R', 'R']) await click(`Xoay ${move}`)
  expect(onSolved).toHaveBeenCalledTimes(1)
  await click('Hoàn tác nước cuối')
  await click('Xoay R')
  expect(onSolved).toHaveBeenCalledTimes(1)
  await click('Bắt đầu lại bài tập')
  expect(host.textContent).toContain('Chưa có nước xoay.')
  await click("Xoay U'")
  await click("Xoay R'")
  expect(onSolved).toHaveBeenCalledTimes(2)
})

it('shows loader errors without reporting success and allows retry', async () => {
  const onSolved = vi.fn()
  const spy = vi.spyOn(cube3x3x3, 'kpuzzle').mockRejectedValueOnce(new Error('load failed'))
  await act(async () => root.render(<LessonCubeExercise onSolved={onSolved} />))
  await act(async () => { await vi.waitFor(() => expect(host.querySelector('[role="alert"]')).not.toBeNull()) })
  expect(onSolved).not.toHaveBeenCalled()
  spy.mockRestore()
  await act(async () => { (Array.from(host.querySelectorAll('button')).find((button) => button.textContent === 'Thử tải lại') as HTMLButtonElement).click() })
  await ready()
  expect(host.querySelector('[role="alert"]')).toBeNull()
  expect(onSolved).not.toHaveBeenCalled()
})

it('ignores a loader resolution after unmount', async () => {
  const kpuzzle = await cube3x3x3.kpuzzle()
  let resolve!: (value: typeof kpuzzle) => void
  vi.spyOn(cube3x3x3, 'kpuzzle').mockReturnValue(new Promise((done) => { resolve = done }))
  const onSolved = vi.fn()
  await act(async () => root.render(<LessonCubeExercise onSolved={onSolved} />))
  await act(async () => root.render(null))
  await act(async () => resolve(kpuzzle))
  expect(host.textContent).toBe('')
  expect(onSolved).not.toHaveBeenCalled()
})
