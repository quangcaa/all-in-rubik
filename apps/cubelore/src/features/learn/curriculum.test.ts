import { describe, expect, it } from 'vitest'
import { ACADEMY_GROUPS, ACADEMY_LESSONS, CFOP_STARTER, FOUNDATION, gradeLesson, isPassed, lessonById, recommendLesson } from './curriculum'
import { validateAcademyBackup } from './academyValidation'
import type { AcademyProgress } from '@rubik/shared/lib/types'

const lesson = FOUNDATION[0]!
const correct = Object.fromEntries(lesson.questions.map((q) => [q.id, q.correct]))
const passed: AcademyProgress = { lessonId: lesson.id, contentVersion: 1, answers: correct, status: 'passed', updatedAt: 1 }

describe('Foundation curriculum', () => {
  it('has stable unique IDs, valid questions, existing prerequisites and an acyclic graph', () => {
    expect(FOUNDATION.map((l) => [l.id, l.version])).toEqual([['pieces', 1], ['notation', 1], ['inverse', 1], ['preservation', 1]])
    expect(CFOP_STARTER.map((l) => [l.id, l.version])).toEqual([['cfop-cross', 1], ['cfop-f2l-pairs', 1], ['cfop-f2l-intuitive', 1]])
    expect(CFOP_STARTER.map((l) => l.prerequisites)).toEqual([['preservation'], ['cfop-cross'], ['cfop-f2l-pairs']])
    expect(ACADEMY_GROUPS.flatMap((g) => g.lessons)).toEqual(ACADEMY_LESSONS)
    expect(new Set(ACADEMY_LESSONS.map((l) => l.id)).size).toBe(7)
    const visited = new Set<string>()
    const active = new Set<string>()
    const visit = (id: string) => {
      expect(active.has(id)).toBe(false)
      if (visited.has(id)) return
      const value = lessonById(id)
      expect(value).toBeDefined()
      active.add(id)
      for (const prerequisite of value!.prerequisites) visit(prerequisite)
      active.delete(id)
      visited.add(id)
    }
    for (const l of ACADEMY_LESSONS) {
      visit(l.id)
      expect(l.questions.length).toBeGreaterThan(0)
      expect(new Set(l.questions.map((q) => q.id)).size).toBe(l.questions.length)
      for (const q of l.questions) expect(q.correct >= 0 && q.correct < q.options.length).toBe(true)
    }
  })
  it('recommends Cross after Foundation and resumes current CFOP drafts without blocking free reading', () => {
    const foundationPassed: AcademyProgress[] = FOUNDATION.map((l) => ({ lessonId: l.id, contentVersion: l.version, status: 'passed', answers: Object.fromEntries(l.questions.map((q) => [q.id, q.correct])), updatedAt: 1 }))
    expect(recommendLesson(foundationPassed)?.id).toBe('cfop-cross')
    expect(recommendLesson([{ ...passed, lessonId: 'cfop-f2l-intuitive', status: 'learning', answers: {}, updatedAt: 9 }])?.id).toBe('cfop-f2l-intuitive')
    const allPassed: AcademyProgress[] = ACADEMY_LESSONS.map((l) => ({ ...passed, lessonId: l.id }))
    expect(recommendLesson(allPassed)).toBeUndefined()
    expect(FOUNDATION.filter((l) => isPassed(l, allPassed.find((p) => p.lessonId === l.id)))).toHaveLength(4)
    for (const l of CFOP_STARTER) {
      expect(l.questions.length).toBeGreaterThanOrEqual(3)
      expect(l.questions.length).toBeLessThanOrEqual(4)
      expect(l.practice).not.toBe(true)
      expect(gradeLesson(l, {}).passed).toBe(false)
      expect(gradeLesson(l, Object.fromEntries(l.questions.map((q) => [q.id, q.correct]))).passed).toBe(true)
    }
  })
  it('does not count historic, future or retired progress toward current completion', () => {
    const current = { ...lesson, version: 2 }
    const records = [passed, { ...passed, lessonId: 'retired-lesson' }, { ...passed, contentVersion: 3 }]
    expect(isPassed(current, records[0])).toBe(false)
    expect(isPassed(lesson, records[2])).toBe(false)
    const retiredAndFuture = records.slice(1)
    expect(FOUNDATION.filter((l) => isPassed(l, retiredAndFuture.find((p) => p.lessonId === l.id)))).toHaveLength(0)
    expect(recommendLesson(retiredAndFuture)?.id).toBe('pieces')
    expect(isPassed(current, { ...passed, contentVersion: 2 })).toBe(true)
  })
  it('does not pass missing or wrong answers', () => {
    expect(gradeLesson(lesson, {}).passed).toBe(false)
    expect(gradeLesson(lesson, { ...correct, edge: 0 }).passed).toBe(false)
    expect(gradeLesson(lesson, correct)).toEqual({ score: 2, total: 2, passed: true })
  })
  it('recommends an eligible next lesson, resumes recent work and invalidates old versions', () => {
    expect(recommendLesson([])?.id).toBe('pieces')
    expect(recommendLesson([passed])?.id).toBe('notation')
    expect(recommendLesson([{ ...passed, lessonId: 'preservation', status: 'learning' }])?.id).toBe('preservation')
    expect(isPassed(lesson, { ...passed, contentVersion: 0 })).toBe(false)
    expect(recommendLesson([{ ...passed, contentVersion: 0 }])?.id).toBe('pieces')
  })
})

describe('Academy backup validation', () => {
  it('accepts current records and rejects forged completion or duplicate keys', () => {
    expect(validateAcademyBackup([passed], []).progress).toEqual([passed])
    expect(() => validateAcademyBackup([{ ...passed, answers: {} }], [])).toThrow()
    expect(() => validateAcademyBackup([passed, passed], [])).toThrow()
  })
  it.each([{ updatedAt: -1 }, { answers: { edge: 999 } }, { answers: { fake: 0 } }, { contentVersion: 0 }, { lessonId: '' }, { status: 'mastered' }])('rejects invalid progress %j', (change) => {
    expect(() => validateAcademyBackup([{ ...passed, ...change }], [])).toThrow()
  })
  it('checks assessment grades against actual answers', () => {
    const assessment = { id: 'attempt', lessonId: lesson.id, contentVersion: 1, answers: correct, score: 2, total: 2, passed: true, createdAt: 1 }
    expect(validateAcademyBackup([], [assessment]).assessments).toEqual([assessment])
    expect(() => validateAcademyBackup([], [{ ...assessment, score: 0 }])).toThrow()
    expect(() => validateAcademyBackup([], [assessment, assessment])).toThrow()
  })
})
