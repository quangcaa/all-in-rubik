// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Link, MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cube3x3x3 } from 'cubing/puzzles'
import { BEGINNER_DEMO_GRIP, BEGINNER_STEPS } from '@rubik/shared/data/beginner'
import { getFormulaPreview } from '@rubik/shared/formula/formulaPattern'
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

it('shows a 3D/2D stage for every example, without hint text, and falls back to 2D on step navigation', async () => {
  const step = BEGINNER_STEPS.find((entry) => entry.algs.length > 1)!
  const next = BEGINNER_STEPS.find((entry) => entry.id !== step.id)!
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  try {
    await act(async () => root.render(<MemoryRouter initialEntries={[`/learn/beginner#${step.id}`]}><BeginnerPage /><Link id="next-step" to={`#${next.id}`}>Next step</Link></MemoryRouter>))
    expect(host.querySelectorAll('.formula-beginner article .formula-stage')).toHaveLength(step.algs.length)
    expect(getContext).toHaveBeenCalled()
    await vi.waitFor(() => expect(host.querySelectorAll('.formula-stage .formula-diagram svg')).toHaveLength(step.algs.length))
    expect(host.querySelector('.formula-preview-cube')).toBeNull()
    expect(host.querySelectorAll('.formula-stage .formula-player')).toHaveLength(step.algs.length)
    expect([...host.querySelectorAll('.formula-beginner article button')].every((button) => button.closest('.formula-player'))).toBe(true)
    expect(host.textContent).not.toMatch(/kéo|Xem 3D|Bạn vẫn có thể/i)
    await act(async () => host.querySelector<HTMLAnchorElement>('#next-step')!.click())
    expect(host.querySelector('section[id]')?.id).toBe(next.id)
    await vi.waitFor(() => expect(host.querySelectorAll('.formula-stage .formula-diagram svg')).toHaveLength(next.algs.length))
  } finally { getContext.mockRestore() }
})

it('keeps the physical demo setup and yellow-up orientation in all Beginner previews', async () => {
  const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
  for (const step of BEGINNER_STEPS) {
    for (const entry of step.algs) {
      const setup = `${BEGINNER_DEMO_GRIP} ${entry.demo.setupAlg}`
      const preview = await getFormulaPreview({ setup })
      const pattern = solved.applyAlg(preview.setup).patternData
      expect(pattern).toEqual(solved.applyAlg(setup).patternData)
      expect(pattern.CENTERS.pieces[0]).toBe(5)
    }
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
