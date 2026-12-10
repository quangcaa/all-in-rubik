// @vitest-environment happy-dom
import { act, Profiler } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FormulaDiagram } from '@rubik/shared/formula/FormulaDiagram'
import { autoplayDelay, FormulaStage } from './FormulaStage'
import { formulaMoves, getFormulaPreview, getFormulaPuzzle } from '@rubik/shared/formula/formulaPattern'

const mocks = vi.hoisted(() => ({ preview: [] as string[], maskFails: false }))
vi.mock('@rubik/shared/formula/FormulaPreview', () => ({ FormulaPreview: ({ played }: { played?: string }) => { mocks.preview.push(played ?? ''); return null } }))
vi.mock('@rubik/shared/formula/formulaPattern', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rubik/shared/formula/formulaPattern')>()
  return { ...actual, getFormulaMask: (stickering?: string) => (mocks.maskFails ? Promise.reject(new Error('mask')) : actual.getFormulaMask(stickering)) }
})

let root: Root
let host: HTMLDivElement
const button = (label: string) => host.querySelector<HTMLButtonElement>(`.formula-player button[aria-label="${label}"]`)!
const run = () => host.querySelector<HTMLButtonElement>('.formula-player-run')!
const status = () => host.querySelector('.formula-player-status')!.textContent
const progress = () => host.querySelector('progress')!.value
const current = () => host.querySelector('.formula-track [aria-current="step"]')?.textContent
const fills = (scope: ParentNode) => [...scope.querySelectorAll<SVGElement>('.formula-diagram svg *')].map((s) => s.style.fill).filter(Boolean)
const click = async (element: HTMLElement) => { await act(async () => element.click()) }
const settle = async (until: () => boolean) => {
  for (let i = 0; i < 200 && !until(); i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5)))
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  mocks.preview.length = 0
  mocks.maskFails = false
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('formulaMoves', () => {
  it('expands repeated groups and keeps slice moves', () => {
    expect(formulaMoves("(R' D' R D)4")).toHaveLength(16)
    expect(formulaMoves("M2 U M U2 M' U M2")).toEqual(['M2', 'U', 'M', 'U2', "M'", 'U', 'M2'])
    expect(() => formulaMoves('R (U')).toThrow()
  })

  it('keeps each Square-1 pair together when expanding groups', () => {
    expect(formulaMoves('((1, 0) / (0, -3))2')).toEqual(['(1, 0)', '/', '(0, -3)', '(1, 0)', '/', '(0, -3)'])
  })
})

describe('step mode', () => {
  it('runs a Square-1 pair and slash as two steps and reaches the correct final pattern', async () => {
    const alg = '(1, 0) /'
    await act(async () => root.render(<FormulaStage puzzle="sq1" setup="" run={alg} label="Square-1" />))
    expect([...host.querySelectorAll('.formula-track li')].map((li) => li.textContent)).toEqual(['(1, 0)', '/'])
    expect(status()).toBe('Trạng thái đầu · 2 nước')

    await click(button('Bước sau'))
    expect(status()).toBe('Bước 1/2 · (1, 0)')
    expect(mocks.preview.at(-1)).toBe('(1, 0)')
    await click(button('Bước sau'))
    expect(status()).toBe('Hoàn tất 2/2')
    expect(button('Bước sau').disabled).toBe(true)

    const solved = (await getFormulaPuzzle('sq1').loader.kpuzzle()).defaultPattern()
    const final = await getFormulaPreview({ puzzle: 'sq1', setup: '', played: mocks.preview.at(-1) })
    expect(solved.applyAlg(final.setup).isIdentical(solved.applyAlg(alg))).toBe(true)
  })

  it('advances one turn per press and updates track, progress, 3D and 2D', async () => {
    await act(async () => root.render(<FormulaStage setup="F" run="R U R' U'" label="Mẫu" />))
    await settle(() => fills(host).length > 0)
    expect(status()).toBe('Trạng thái đầu · 4 nước')
    expect(button('Bước trước').disabled).toBe(true)

    await click(button('Bước sau'))
    await click(button('Bước sau'))
    expect(current()).toBe('U')
    expect(progress()).toBe(2)
    expect(status()).toBe('Bước 2/4 · U')
    expect(mocks.preview.at(-1)).toBe('R U')
    expect([...host.querySelectorAll('.formula-track li')].map((li) => li.getAttribute('data-state'))).toEqual(['done', 'current', 'next', 'next'])

    const reference = document.createElement('div')
    const referenceRoot = createRoot(reference)
    await act(async () => referenceRoot.render(<FormulaDiagram setup="F R U" label="ref" />))
    await settle(() => fills(reference).length > 0 && fills(host).join() === fills(reference).join())
    expect(fills(host)).toEqual(fills(reference))
    await act(async () => referenceRoot.unmount())

    await click(button('Bước trước'))
    expect(current()).toBe('R')
    await click(button('Về đầu'))
    expect(progress()).toBe(0)
    expect(current()).toBeUndefined()
    for (let i = 0; i < 4; i++) await click(button('Bước sau'))
    expect(status()).toBe('Hoàn tất 4/4')
    expect(button('Bước sau').disabled).toBe(true)
  })

  it('resets progress when the formula changes', async () => {
    await act(async () => root.render(<FormulaStage run="R U" label="Mẫu" />))
    await click(button('Bước sau'))
    await act(async () => root.render(<FormulaStage run="F U" label="Mẫu" />))
    expect(progress()).toBe(0)
    expect(status()).toBe('Trạng thái đầu · 2 nước')
  })
})

describe('autoplay mode', () => {
  it('runs every turn in order, pauses, resumes and restarts', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await act(async () => root.render(<FormulaStage run="R U2 R' U'" label="Mẫu" />))
    await click(run())
    expect(run().getAttribute('aria-pressed')).toBe('true')
    await act(async () => vi.advanceTimersByTime(0))
    expect(current()).toBe('R')
    expect(status()).toBe('Đang chạy 1/4')
    await act(async () => vi.advanceTimersByTime(autoplayDelay('R')))
    expect(current()).toBe('U2')

    await click(run())
    await act(async () => vi.advanceTimersByTime(5000))
    expect(progress()).toBe(2)
    expect(run().textContent).toBe('Chạy tiếp')

    await click(run())
    await act(async () => vi.advanceTimersByTime(0))
    expect(current()).toBe("R'")
    await act(async () => vi.advanceTimersByTime(autoplayDelay("R'")))
    expect(status()).toBe('Hoàn tất 4/4')
    expect(run().getAttribute('aria-pressed')).toBe('false')
    expect(mocks.preview.at(-1)).toBe("R U2 R' U'")

    await click(run())
    await act(async () => vi.advanceTimersByTime(0))
    expect(progress()).toBe(1)
  })

  it('stops when a manual step is pressed during the run', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await act(async () => root.render(<FormulaStage run="R U R' U'" label="Mẫu" />))
    await click(run())
    await act(async () => vi.advanceTimersByTime(0))
    await click(button('Bước sau'))
    await act(async () => vi.advanceTimersByTime(5000))
    expect(progress()).toBe(2)
    expect(run().getAttribute('aria-pressed')).toBe('false')
  })
})

describe('failures', () => {
  it('disables the controls for an unreadable formula', async () => {
    await act(async () => root.render(<FormulaStage setup="R" run="R (U" label="Mẫu" />))
    expect(status()).toBe('Không đọc được công thức này')
    expect([...host.querySelectorAll<HTMLButtonElement>('.formula-player button')].every((b) => b.disabled)).toBe(true)
  })

  it('stops autoplay and marks the step when drawing fails', async () => {
    await act(async () => root.render(<FormulaStage run="R U R' U'" label="Mẫu" />))
    mocks.maskFails = true
    await click(run())
    await settle(() => host.querySelector('.formula-track [data-state="failed"]') !== null)
    expect(run().getAttribute('aria-pressed')).toBe('false')
    expect(status()).toMatch(/^Bước 1 lỗi, đã dừng/)
    expect(host.querySelector('.formula-player-status')!.hasAttribute('data-error')).toBe(true)
    mocks.maskFails = false
    await click(button('Về đầu'))
    expect(host.querySelector('[data-state="failed"]')).toBeNull()
  })
})

describe('performance (happy-dom, not a real browser)', () => {
  const alg = "(R' D' R D)4"

  it('measures step mode: commits and time until the 2D view shows each turn', async () => {
    let commits = 0
    await act(async () => root.render(<Profiler id="stage" onRender={() => { commits++ }}><FormulaStage setup="F" run={alg} label="Mẫu" /></Profiler>))
    await settle(() => fills(host).length > 0)
    const times: number[] = []
    const perStep: number[] = []
    for (let i = 0; i < 16; i++) {
      const before = fills(host).join()
      const start = commits
      const t = performance.now()
      await click(button('Bước sau'))
      perStep.push(commits - start)
      await settle(() => fills(host).join() !== before)
      times.push(performance.now() - t)
    }
    const sorted = [...times].sort((a, b) => a - b)
    console.info(`[perf] step: ${perStep.join(',')} commits/press; 2D median ${sorted[8].toFixed(1)}ms, max ${sorted[15].toFixed(1)}ms`)
    expect(Math.max(...perStep)).toBeLessThanOrEqual(1)
  })

  it('measures autoplay: one press, commits and scheduled duration', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    let commits = 0
    await act(async () => root.render(<Profiler id="stage" onRender={() => { commits++ }}><FormulaStage run={alg} label="Mẫu" /></Profiler>))
    commits = 0
    await click(run())
    const moves = formulaMoves(alg)
    const delays = [0, ...moves.slice(0, -1).map(autoplayDelay)]
    const scheduled = delays.reduce((sum, delay) => sum + delay, 0)
    for (const delay of delays) await act(async () => vi.advanceTimersByTime(delay))
    expect(status()).toBe('Hoàn tất 16/16')
    console.info(`[perf] autoplay: 1 press, ${commits} commits for 16 turns, ${scheduled}ms scheduled`)
    expect(commits).toBeLessThanOrEqual(16 + 2)
  })
})
