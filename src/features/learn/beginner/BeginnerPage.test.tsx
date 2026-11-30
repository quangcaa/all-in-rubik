// @vitest-environment happy-dom
import { act, useImperativeHandle } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import type { TwistyCubeProps } from '../../../components/cube/TwistyCube'
import { BEGINNER_COVERAGE, BEGINNER_DEMO_GRIP, BEGINNER_STEPS } from '../../../data/beginner'

const controls = vi.hoisted(() => ({ play: vi.fn(), pause: vi.fn(), jumpToStart: vi.fn(), jumpToEnd: vi.fn(), addMove: vi.fn() }))
vi.mock('../../../components/cube/TwistyCube', () => ({
  TwistyCube: ({ ref, alg, setupAlg, setupAnchor }: TwistyCubeProps) => {
    useImperativeHandle(ref, () => ({ ...controls, player: null }))
    return <div data-testid="case-cube" data-alg={alg} data-setup={setupAlg} data-anchor={setupAnchor} />
  },
}))
import BeginnerPage from './BeginnerPage'

const host = document.createElement('div')
const root = createRoot(host)
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
afterEach(async () => { await act(async () => root.render(null)); vi.clearAllMocks() })

it('shows coverage, notation/Foundation links, all original anchors and no speed promise', async () => {
  await act(async () => root.render(<MemoryRouter><BeginnerPage /></MemoryRouter>))
  expect(host.textContent).toContain(BEGINNER_COVERAGE)
  expect(host.querySelector('a[href="/learn/notation"]')).not.toBeNull()
  expect(host.querySelector('a[href="/learn/roadmap"]')).not.toBeNull()
  for (const s of BEGINNER_STEPS) expect(host.querySelector(`section[id="${s.id}"]`)).not.toBeNull()
  expect(host.textContent).not.toContain('under a minute')
  expect(host.textContent).toContain('Tiền điều kiện')
  expect(host.textContent).toContain('Bảo toàn')
})

it('switches both algorithm and actual starting setup, waits for Play, and resets to the case', async () => {
  await act(async () => root.render(<MemoryRouter><BeginnerPage /></MemoryRouter>))
  for (const a of BEGINNER_STEPS.flatMap((s) => s.algs)) {
    const button = Array.from(host.querySelectorAll('button')).find((b) => b.getAttribute('aria-label') === `Show case ${a.name} in 3D`)!
    expect(button.className).toContain('min-h-11')
    await act(async () => button.click())
    const cube = host.querySelector('[data-testid="case-cube"]')!
    expect(cube.getAttribute('data-alg')).toBe(a.alg)
    expect(cube.getAttribute('data-setup')).toBe(`${BEGINNER_DEMO_GRIP} ${a.demo.setupAlg}`)
    expect(cube.getAttribute('data-anchor')).toBe('start')
    expect(button.getAttribute('aria-pressed')).toBe('true')
  }
  expect(controls.play).not.toHaveBeenCalled()
  await act(async () => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'Play')!.click())
  expect(controls.play).toHaveBeenCalledOnce()
  controls.jumpToStart.mockClear()
  await act(async () => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'Reset case')!.click())
  expect(controls.jumpToStart).toHaveBeenCalledOnce()
  expect(controls.pause).toHaveBeenCalled()
})
