// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CFOP_STARTER, FOUNDATION } from './curriculum'
import AcademyLessonPage from './AcademyLessonPage'
import LearnHome from './LearnHome'
import AcademyMethodsPage from './AcademyMethodsPage'
import AcademyRoadmapPage from './AcademyRoadmapPage'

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
vi.mock('@rubik/shared/components/cube/LessonCubeExercise', () => ({ LessonCubeExercise: () => <div>Optional cube exercise</div> }))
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
  it.each(CFOP_STARTER)('reads $id freely, grades and restores CFOP draft/results on remount', async (lesson) => {
    await mountLesson(lesson.id)
    expect(container.textContent).toContain(`CFOP khởi đầu · Bài ${CFOP_STARTER.indexOf(lesson) + 1} / 3`)
    expect(container.textContent).toContain('Vẫn có thể đọc')
    expect(container.textContent).not.toContain('Optional cube exercise')
    expect(container.querySelector('button[type="submit"]')?.hasAttribute('disabled')).toBe(true)
    const first = lesson.questions[0]!
    await answer(first.id, (first.correct + 1) % first.options.length)
    for (const q of lesson.questions.slice(1)) await answer(q.id, q.correct)
    await submit()
    expect(container.textContent).toContain('Chưa đạt')
    expect(container.textContent).toContain(first.explanation)
    await answer(first.id, first.correct)
    await act(async () => root.unmount())
    root = createRoot(container)
    await mountLesson(lesson.id)
    expect(container.querySelectorAll<HTMLInputElement>(`input[name="${first.id}"]`)[first.correct]?.checked).toBe(true)
    await submit()
    expect(storage.progress.get(lesson.id)).toMatchObject({ status: 'passed', contentVersion: 1 })
    await act(async () => root.unmount())
    root = createRoot(container)
    await mountLesson(lesson.id)
    expect(container.textContent).toContain('Đã đạt kiểm tra kiến thức')
    const nextLink = [...container.querySelectorAll('a')].find((a) => a.textContent?.startsWith('Bài tiếp:'))
    const next = CFOP_STARTER[CFOP_STARTER.indexOf(lesson) + 1]
    expect(nextLink?.getAttribute('href')).toBe(next ? `/learn/lesson/${next.id}` : undefined)
    if (!next) expect([...container.querySelectorAll('a')].find((a) => a.textContent?.startsWith('Cuối nhóm'))?.getAttribute('href')).toBe('/learn/methods')
  })
  it('connects Foundation to Cross and resolves cross-group prerequisites on the roadmap', async () => {
    await mountLesson('preservation')
    expect([...container.querySelectorAll('a')].find((a) => a.textContent?.startsWith('Bài tiếp:'))?.getAttribute('href')).toBe('/learn/lesson/cfop-cross')
    await act(async () => root.render(<MemoryRouter><AcademyRoadmapPage /></MemoryRouter>))
    expect(container.querySelectorAll('.academy-roadmap-node')).toHaveLength(7)
    expect([...container.querySelectorAll('#cfop .lore-stage h3')].map((heading) => heading.textContent)).toEqual(['Cross', 'F2L', 'OLL', 'PLL'])
    const cross = container.querySelector('#cfop .lore-stage a[href="/learn/lesson/cfop-cross"]')!.closest('li')!
    expect(cross.textContent).toContain(FOUNDATION[3]!.title)
    expect(cross.querySelector('a[href="/learn/lesson/preservation"]')).not.toBeNull()
    expect(container.querySelector('#beginner a[href="/learn/beginner#white-cross"]')).not.toBeNull()
    expect(container.querySelector('#cfop a[href="/a/3x3/oll"]')).not.toBeNull()
    expect(container.querySelector('#cfop a[href="/a/3x3/pll"]')).not.toBeNull()
    const stages = [...container.querySelectorAll('#cfop .lore-stage')]
    expect(stages.map((stage) => stage.querySelector('a[href^="/t?"]')?.getAttribute('href'))).toEqual([
      undefined, '/t?set=f2l', '/t?set=oll', '/t?set=pll',
    ])
    expect(container.querySelector('#beginner a[href^="/t"]')).toBeNull()
  })
  it('counts only results for current lessons and identifies what changed', async () => {
    const [current, outdated] = CFOP_STARTER
    for (const [lesson, version] of [[current, current.version], [outdated, outdated.version - 1]] as const) {
      storage.progress.set(lesson.id, { lessonId: lesson.id, contentVersion: version, status: 'passed', answers: {}, updatedAt: 1 })
    }
    await act(async () => root.render(<MemoryRouter><AcademyRoadmapPage /></MemoryRouter>))
    expect(container.querySelector('.lore-study-progress strong')?.textContent).toBe('1/7')
    const row = (id: string) => container.querySelector(`.lore-row-link[href="/learn/lesson/${id}"]`)?.closest('li')?.textContent
    expect(row(current.id)).toContain('Đã đạt kiểm tra')
    expect(row(outdated.id)).toContain('Nội dung mới, cần kiểm tra lại')
  })
  it('discovers/resumes CFOP with separate counts and resolves recent CFOP assessments', async () => {
    for (const lesson of FOUNDATION) storage.progress.set(lesson.id, { lessonId: lesson.id, contentVersion: 1, status: 'passed', answers: {}, updatedAt: 1 })
    const lesson = CFOP_STARTER[1]!
    storage.progress.set(lesson.id, { lessonId: lesson.id, contentVersion: 1, status: 'learning', answers: {}, updatedAt: 10 })
    storage.assessments.set('recent', { id: 'recent', lessonId: lesson.id, contentVersion: 1, answers: {}, score: 0, total: 4, passed: false, createdAt: 10 })
    await act(async () => root.render(<MemoryRouter initialEntries={['/learn?dashboard=1']}><LearnHome /></MemoryRouter>))
    expect([...container.querySelectorAll('a')].find((a) => a.textContent?.includes('Vào bài học'))?.getAttribute('href')).toBe(`/learn/lesson/${lesson.id}`)
    expect(container.querySelector('progress[aria-label="Bài Foundation đạt kiểm tra"]')?.getAttribute('max')).toBe('4')
    expect(container.querySelector('progress[aria-label="Bài Foundation đạt kiểm tra"]')?.getAttribute('value')).toBe('4')
    expect(container.querySelector('progress[aria-label="Bài CFOP khởi đầu đạt kiểm tra"]')?.getAttribute('max')).toBe('3')
    expect(container.querySelector('.border-t li a')?.textContent).toBe(lesson.title)
    for (const l of CFOP_STARTER) expect(container.querySelector(`a[href="/learn/lesson/${l.id}"]`)).not.toBeNull()
    await act(async () => root.render(<MemoryRouter><AcademyMethodsPage /></MemoryRouter>))
    for (const l of CFOP_STARTER) expect(container.querySelector(`a[href="/learn/lesson/${l.id}"]`)).not.toBeNull()
    expect([...container.querySelectorAll('a[href="/learn/f2l"]')].some((a) => a.textContent?.includes('Thư viện'))).toBe(true)
  })
  it.each([
    { label: 'Phiên bản cũ', lessonId: FOUNDATION[0]!.id, contentVersion: FOUNDATION[0]!.version - 1 },
    { label: 'Phiên bản mới hơn chương trình hiện tại', lessonId: CFOP_STARTER[0]!.id, contentVersion: CFOP_STARTER[0]!.version + 1 },
    { label: 'Bài không còn trong chương trình hiện tại', lessonId: 'retired-lesson', contentVersion: 7 },
  ])('distinguishes $label from current Foundation/CFOP assessments without changing completion', async (other) => {
    for (const lesson of [...FOUNDATION, ...CFOP_STARTER]) storage.progress.set(lesson.id, { lessonId: lesson.id, contentVersion: lesson.version, status: 'passed', answers: {}, updatedAt: 1 })
    const records = [
      { id: 'foundation-current', lessonId: FOUNDATION[0]!.id, contentVersion: FOUNDATION[0]!.version, passed: true, createdAt: 10 },
      { id: 'cfop-current', lessonId: CFOP_STARTER[0]!.id, contentVersion: CFOP_STARTER[0]!.version, passed: false, createdAt: 20 },
      { id: 'other', lessonId: other.lessonId, contentVersion: other.contentVersion, passed: true, createdAt: 30 },
    ].map((record) => ({ ...record, answers: {}, score: record.passed ? 4 : 0, total: 4 }))
    for (const record of records) storage.assessments.set(record.id, record)
    const savedProgress = structuredClone([...storage.progress.values()])
    await act(async () => root.render(<MemoryRouter initialEntries={['/learn?dashboard=1']}><LearnHome /></MemoryRouter>))
    const rows = [...container.querySelectorAll('.border-t li')]
    expect(rows).toHaveLength(3)
    expect(rows[0]!.textContent).toContain(`Phiên bản ${other.contentVersion} · ${other.label}`)
    expect(rows[0]!.textContent).toContain('Kết quả đã lưu: Đạt kiểm tra')
    expect(rows[0]!.textContent).toContain('Không tính hoàn thành nội dung hiện tại')
    expect(rows[0]!.querySelector('a')).toBeNull()
    if (other.lessonId === 'retired-lesson') expect(rows[0]!.textContent).toContain(other.lessonId)
    for (const [index, lesson, result] of [[1, CFOP_STARTER[0]!, 'Cần học lại'], [2, FOUNDATION[0]!, 'Đạt kiểm tra']] as const) {
      expect(rows[index]!.querySelector('a')?.getAttribute('href')).toBe(`/learn/lesson/${lesson.id}`)
      expect(rows[index]!.textContent).toContain(`Phiên bản ${lesson.version} · Nội dung hiện tại`)
      expect(rows[index]!.textContent).toContain(result)
      expect(rows[index]!.textContent).not.toContain('Không tính hoàn thành')
    }
    for (const [group, count] of [['Foundation', 4], ['CFOP khởi đầu', 3]] as const) {
      const progress = container.querySelector(`progress[aria-label="Bài ${group} đạt kiểm tra"]`)
      expect(progress?.getAttribute('value')).toBe(String(count))
      expect(progress?.getAttribute('max')).toBe(String(count))
    }
    expect([...storage.assessments.values()]).toEqual(records)
    expect([...storage.progress.values()]).toEqual(savedProgress)
    expect(storage.academyProgress.put).not.toHaveBeenCalled()
    expect(storage.academyAssessments.add).not.toHaveBeenCalled()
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
    await act(async () => root.render(<MemoryRouter initialEntries={['/learn?dashboard=1']}><LearnHome /></MemoryRouter>))
    expect(container.textContent).toContain('Tiếp tục học')
    const primary = [...container.querySelectorAll('a')].find((a) => a.textContent?.includes('Vào bài học'))
    expect(primary?.getAttribute('href')).toBe(`/learn/lesson/${FOUNDATION[2]!.id}`)
    await act(async () => root.render(<MemoryRouter><AcademyMethodsPage /></MemoryRouter>))
    for (const id of ['cfop', 'roux', 'zz', 'petrus']) expect(container.querySelector(`#${id}`)).not.toBeNull()
    expect(container.textContent).toContain('chưa phải khóa học đầy đủ')
  })
})
