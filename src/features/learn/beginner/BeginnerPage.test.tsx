// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BEGINNER_STEPS } from '../../../data/beginner'
import BeginnerPage from './BeginnerPage'

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

const render = async (suffix: string) => {
  await act(async () => root.render(<MemoryRouter key={suffix} initialEntries={[`/learn/beginner${suffix}`]}><BeginnerPage /></MemoryRouter>))
}

it('preserves the seven old anchors, all eight complete formulas and static recognition diagrams', async () => {
  expect(BEGINNER_STEPS).toHaveLength(7)
  expect(BEGINNER_STEPS.flatMap((step) => step.algs)).toHaveLength(8)
  for (const step of BEGINNER_STEPS) {
    await render(`#${step.id}`)
    const section = host.querySelector('section[id]')!
    expect(section.id).toBe(step.id)
    expect([...section.querySelectorAll('code')].map((code) => code.textContent)).toEqual(step.algs.map((entry) => entry.alg))
    expect(section.textContent).toContain('Trắng ở D · Vàng ở U')
    expect([...section.querySelectorAll('article ul')].every((list) => list.querySelector('li'))).toBe(true)
    await vi.waitFor(() => expect(section.querySelectorAll('[role="img"] svg')).toHaveLength(step.algs.length))
    expect(host.querySelector('a[href^="/learn/lesson"], a[href="/learn/notation"], a[href="/learn/roadmap"], twisty-player, canvas')).toBeNull()
    expect(host.textContent).not.toMatch(/quiz|playback|reset case|show case.*3d/i)
  }
})

it.each([
  ['white-cross', ['trắng hướng U', 'khớp tâm F', 'DF chưa đúng']],
  ['yellow-cross', ['UL và UR', 'UB và UL', 'Dot: chọn F bất kỳ', 'nhận diện lại', 'đủ bốn cạnh']],
  ['yellow-edges-permute', ['cả bốn vị trí U', 'ở UB', 'UF → UR → UL → UF']],
  ['yellow-corners-permute', ['UFR, không phải UBR', 'không xoay riêng U']],
  ['yellow-corners-orient', ['mọi viên đúng nhà', 'UFR hướng F', 'UBR hướng B', 'hai góc U còn lại', 'giữ F cố định', '2 hoặc 4 lần', 'đủ D cuối', 'Chỉ dùng U', 'chỉnh U để khớp màu bên']],
] as const)('keeps applicability and stop conditions for %s via the legacy stage query', async (id, conditions) => {
  await render(`?stage=${id}&view=guide`)
  expect(host.querySelector('section[id]')?.id).toBe(id)
  for (const condition of conditions) expect(host.textContent).toContain(condition)
})
