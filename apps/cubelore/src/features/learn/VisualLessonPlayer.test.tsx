// @vitest-environment happy-dom
import { act, useImperativeHandle } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { TwistyCubeProps } from '@rubik/shared/components/cube/TwistyCube'
import { VisualLessonPlayer } from './VisualLessonPlayer'
import { LESSON_VISUALS, milestoneSetup } from './visualLessons'

const state = vi.hoisted(() => ({ props: null as TwistyCubeProps | null, play: vi.fn(), pause: vi.fn(), jumpToStart: vi.fn(), jumpToEnd: vi.fn() }))
vi.mock('@rubik/shared/components/cube/TwistyCube', () => ({
  TwistyCube: (props: TwistyCubeProps) => {
    state.props = props
    useImperativeHandle(props.ref, () => ({ player: null, play: state.play, pause: state.pause, jumpToStart: state.jumpToStart, jumpToEnd: state.jumpToEnd, addMove: vi.fn() }))
    return <div data-testid="visual-cube" />
  },
}))
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
const host = document.createElement('div')
const root = createRoot(host)
const click = async (label: string) => act(async () => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === label)!.click())
afterEach(async () => { await act(async () => root.render(null)); vi.clearAllMocks() })

it('uses actual timeline completion, explicit snapshots, speed and color controls without autoplay', async () => {
  const lesson = LESSON_VISUALS.inverse
  await act(async () => root.render(<VisualLessonPlayer lesson={lesson} />))
  expect(state.props!.visualization).toBe('3D')
  expect(state.props!.setupAnchor).toBe('start')
  expect(state.props!.initialTimestamp).toBe('start')
  expect(state.play).not.toHaveBeenCalled()
  expect(host.textContent).toContain('Kết quả mong đợi · chưa xác nhận')
  await click('Play')
  expect(state.play).toHaveBeenCalledOnce()
  await act(async () => state.props!.onTimelineChange!({ playing: false, atStart: false, atEnd: false }))
  expect(host.textContent).toContain('Tạm dừng giữa đoạn')
  await act(async () => state.props!.onTimelineChange!({ playing: false, atStart: false, atEnd: true }))
  expect(host.textContent).toContain('Sau đoạn · đã tới cuối timeline')
  await click('Bước tiếp →')
  expect(state.props!.setupAlg).toBe(milestoneSetup(lesson, 1))
  expect(host.textContent).toContain('Trước đoạn')
  await act(async () => { const select = host.querySelector('select')!; select.value = '2'; select.dispatchEvent(new Event('change', { bubbles: true })) })
  expect(state.props!.tempoScale).toBe(2)
  await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
  expect(state.props!.stickeringMask).toBeUndefined()
  await click('Pause')
  expect(state.pause).toHaveBeenCalledOnce()
  await click('Reset case')
  expect(state.props!.setupAlg).toBe(lesson.setup)
  expect(state.props!.initialTimestamp).toBe('start')
  expect(state.play).toHaveBeenCalledOnce()
})

it('jumps to the real endpoint for reduced motion and resets when the lesson changes', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  await act(async () => root.render(<VisualLessonPlayer lesson={LESSON_VISUALS.notation} />))
  await click('Play')
  expect(state.jumpToEnd).toHaveBeenCalledOnce()
  expect(state.play).not.toHaveBeenCalled()
  await click('Bước tiếp →')
  await act(async () => root.render(<VisualLessonPlayer lesson={LESSON_VISUALS.inverse} />))
  expect(state.props!.setupAlg).toBe(LESSON_VISUALS.inverse.setup)
  expect(host.textContent).toContain('Bước 1 /')
  vi.unstubAllGlobals()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
})
