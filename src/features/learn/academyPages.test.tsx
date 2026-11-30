// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FOUNDATION } from './curriculum'
import AcademyLessonPage from './AcademyLessonPage'
import LearnHome from './LearnHome'
import AcademyMethodsPage from './AcademyMethodsPage'

const storage = vi.hoisted(() => {
  const progress = new Map<string, unknown>()
  const assessments = new Map<string, unknown>()
  return {
    progress, assessments,
    academyProgress: { toArray: vi.fn(async () => [...progress.values()]), put: vi.fn(async (p: { lessonId: string }) => { progress.set(p.lessonId, structuredClone(p)) }) },
    academyAssessments: { toArray: vi.fn(async () => [...assessments.values()]), add: vi.fn(async (p: { id: string }) => { assessments.set(p.id, structuredClone(p)) }) },
    transaction: vi.fn(async (_mode: string, _tables: unknown, callback: () => Promise<void>) => callback()),
  }
})
vi.mock('../../db/db', () => ({ db: storage, uid: () => crypto.randomUUID() }))
vi.mock('../../components/cube/LessonCubeExercise', () => ({ LessonCubeExercise: () => <div>Optional cube exercise</div> }))
let root: Root
let container: HTMLDivElement
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  storage.progress.clear()
  storage.assessments.clear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals() })
async function mountLesson(id: string) {
  await act(async () => root.render(<MemoryRouter initialEntries={[`/learn/lesson/${id}`]}><Routes><Route path="/learn/lesson/:lessonId" element={<AcademyLessonPage />} /></Routes></MemoryRouter>))
}
async function answer(name: string, index: number) {
  const radio = container.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)[index]!
  await act(async () => radio.click())
}
async function submit() {
  await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}

describe('Academy learning flow', () => {
  it('persists failed and passed assessments, restores across remount and does not lock reading', async () => {
    await mountLesson('pieces')
    await answer('edge', 0)
    await answer('layer', 1)
    await submit()
    expect(container.textContent).toContain('Chưa đạt')
    expect(storage.progress.get('pieces')).toMatchObject({ status: 'learning' })
    await answer('edge', 1)
    await submit()
    expect(container.textContent).toContain('Đã đạt kiểm tra kiến thức')
    expect(storage.progress.get('pieces')).toMatchObject({ status: 'passed', contentVersion: 1 })
    await act(async () => root.unmount())
    root = createRoot(container)
    await mountLesson('pieces')
    expect(container.querySelectorAll<HTMLInputElement>('input[name="edge"]')[1]?.checked).toBe(true)
    expect(container.textContent).toContain('Đã đạt kiểm tra kiến thức')
    await act(async () => root.unmount())
    root = createRoot(container)
    await mountLesson('preservation')
    expect(container.textContent).toContain('Vẫn có thể đọc')
    expect(container.querySelectorAll('fieldset')).toHaveLength(2)
  })
  it('shows storage write errors without a false pass and allows retry', async () => {
    await mountLesson('pieces')
    await answer('edge', 1)
    await answer('layer', 1)
    storage.transaction.mockRejectedValueOnce(new Error('quota'))
    await submit()
    expect(container.textContent).toContain('Chưa lưu được dữ liệu')
    expect(container.textContent).not.toContain('Đã đạt kiểm tra kiến thức')
    await submit()
    expect(container.textContent).toContain('Đã đạt kiểm tra kiến thức')
  })
  it('dashboard continues the persisted unfinished lesson and methods state actual coverage', async () => {
    storage.progress.set('inverse', { lessonId: 'inverse', contentVersion: 1, status: 'learning', answers: {}, updatedAt: 10 })
    await act(async () => root.render(<MemoryRouter><LearnHome /></MemoryRouter>))
    expect(container.textContent).toContain('Tiếp tục học')
    const primary = [...container.querySelectorAll('a')].find((a) => a.textContent?.includes('Vào bài học'))
    expect(primary?.getAttribute('href')).toBe(`/learn/lesson/${FOUNDATION[2]!.id}`)
    await act(async () => root.render(<MemoryRouter><AcademyMethodsPage /></MemoryRouter>))
    for (const id of ['cfop', 'roux', 'zz', 'petrus']) expect(container.querySelector(`#${id}`)).not.toBeNull()
    expect(container.textContent).toContain('chưa phải khóa học đầy đủ')
  })
})
