// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FOUNDATION } from './curriculum'
import { assessLesson, loadAcademy, saveLessonDraft, useAcademy } from './academyProgress'
import type { AcademyAssessment, AcademyProgress } from '@rubik/shared/lib/types'

const mocks = vi.hoisted(() => {
  const progress = new Map<string, unknown>()
  const attempts = new Map<string, unknown>()
  return {
    progress, attempts,
    academyProgress: { toArray: vi.fn(async () => [...progress.values()]), put: vi.fn(async (p: { lessonId: string }) => { progress.set(p.lessonId, structuredClone(p)) }) },
    academyAssessments: { toArray: vi.fn(async () => [...attempts.values()]), add: vi.fn(async (a: { id: string }) => { attempts.set(a.id, structuredClone(a)) }) },
    transaction: vi.fn(async (_mode: string, _tables: unknown, callback: () => Promise<void>) => callback()),
  }
})
vi.mock('../../db/db', () => ({ db: mocks, uid: () => crypto.randomUUID() }))
let root: Root | undefined
let container: HTMLDivElement
let state: ReturnType<typeof useAcademy>
function Harness() { state = useAcademy(); return null }
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  mocks.progress.clear()
  mocks.attempts.clear()
  container = document.createElement('div')
  document.body.append(container)
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  root = undefined
  container.remove()
  vi.unstubAllGlobals()
})
const lesson = FOUNDATION[0]!
const answers = Object.fromEntries(lesson.questions.map((q) => [q.id, q.correct]))

describe('Academy persistence', () => {
  it('persists drafts independently of completion and resumes after remount', async () => {
    await saveLessonDraft(lesson, { edge: 1 })
    root = createRoot(container)
    await act(async () => root!.render(<Harness />))
    expect(state.progress[0]?.answers).toEqual({ edge: 1 })
    expect(state.progress[0]?.status).toBe('learning')
    await act(async () => root!.unmount())
    root = createRoot(container)
    await act(async () => root!.render(<Harness />))
    expect(state.progress[0]?.contentVersion).toBe(1)
    expect(state.progress[0]?.answers).toEqual({ edge: 1 })
  })
  it('does not complete a failed quiz; records actual answers and grades on success', async () => {
    const failed = await assessLesson(lesson, { edge: 0, layer: 1 })
    expect(failed.progress.status).toBe('learning')
    expect(failed.assessment.passed).toBe(false)
    const success = await assessLesson(lesson, answers)
    expect(success.progress.status).toBe('passed')
    expect(success.assessment.answers).toEqual(answers)
    const loaded = await loadAcademy()
    expect((loaded.progress as AcademyProgress[])[0]?.status).toBe('passed')
    expect((loaded.assessments as AcademyAssessment[])).toHaveLength(2)
    expect(mocks.transaction).toHaveBeenCalledTimes(2)
  })
  it('propagates failed writes and transactions rather than reporting completion', async () => {
    mocks.academyProgress.put.mockRejectedValueOnce(new Error('quota'))
    await expect(saveLessonDraft(lesson, answers)).rejects.toThrow('quota')
    mocks.transaction.mockRejectedValueOnce(new Error('offline storage'))
    await expect(assessLesson(lesson, answers)).rejects.toThrow('offline storage')
    expect(mocks.progress.size).toBe(0)
    expect(mocks.attempts.size).toBe(0)
  })
  it('surfaces a read failure and recovers on retry', async () => {
    mocks.academyProgress.toArray.mockRejectedValueOnce(new Error('blocked'))
    root = createRoot(container)
    await act(async () => root!.render(<Harness />))
    expect(state.loading).toBe(false)
    expect(state.error).toContain('Không đọc được')
    await act(async () => state.retry())
    expect(state.error).toBe('')
    expect(state.loading).toBe(false)
  })
})
