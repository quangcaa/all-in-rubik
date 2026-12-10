import { describe, expect, it } from 'vitest'
import { validateAcademyBackup } from './academyValidation'
import { CFOP_STARTER, FOUNDATION } from './curriculum'

const progress = { lessonId: 'pieces', contentVersion: 1, status: 'passed', answers: { oldQuestion: 4 }, updatedAt: 10 }
const assessment = { id: 'historic', lessonId: 'pieces', contentVersion: 1, answers: { oldQuestion: 4 }, score: 1, total: 1, passed: true, createdAt: 10 }

describe('Academy historical backup validation', () => {
  it('preserves v1 records unchanged after the curriculum moves to v2', () => {
    const lesson = FOUNDATION[0]!
    const version = lesson.version
    try {
      lesson.version = 2
      expect(validateAcademyBackup([progress], [assessment])).toEqual({ progress: [progress], assessments: [assessment] })
    } finally {
      lesson.version = version
    }
  })
  it.each(CFOP_STARTER)('preserves historical CFOP v1 after $id updates without regrading', (lesson) => {
    const version = lesson.version
    const p = { ...progress, lessonId: lesson.id }
    const a = { ...assessment, lessonId: lesson.id }
    try {
      lesson.version = 2
      expect(validateAcademyBackup([p], [a])).toEqual({ progress: [p], assessments: [a] })
    } finally { lesson.version = version }
  })
  it.each([
    { lessonId: 'retired-lesson', contentVersion: 1 },
    { lessonId: 'pieces', contentVersion: 2 },
  ])('preserves records without an exact curriculum: %j', (identity) => {
    const p = { ...progress, ...identity }
    const a = { ...assessment, ...identity }
    expect(validateAcademyBackup([p], [a])).toEqual({ progress: [p], assessments: [a] })
  })
  it.each([
    { lessonId: ' ' }, { contentVersion: Infinity }, { contentVersion: 1.5 },
    { contentVersion: Number.MAX_SAFE_INTEGER + 1 }, { answers: [] }, { answers: null },
    { answers: { q: -1 } }, { answers: { q: 0.5 } }, { answers: { q: Infinity } },
    { answers: { q: '1' } }, { answers: { '': 0 } },
    { answers: JSON.parse('{"__proto__":0}') },
    { updatedAt: NaN }, { updatedAt: Infinity }, { updatedAt: -1 }, { updatedAt: 8.64e15 + 1 },
    { updatedAt: '10' }, { status: 'mastered' },
  ])('rejects structurally corrupt historical progress %j', (change) => {
    expect(() => validateAcademyBackup([{ ...progress, lessonId: 'retired-lesson', ...change }], [])).toThrow()
  })
  it.each([
    { id: '' }, { createdAt: Infinity }, { createdAt: -1 }, { createdAt: '10' },
    { score: -1 }, { score: 2 }, { score: 0.5 }, { score: Infinity }, { score: '1' },
    { total: 0 }, { total: NaN }, { total: 1.5 }, { passed: 'true' }, { passed: false },
    { answers: {} }, { answers: { q: 0, other: 1 } },
  ])('rejects structurally corrupt historical assessments %j', (change) => {
    expect(() => validateAcademyBackup([], [{ ...assessment, lessonId: 'retired-lesson', ...change }])).toThrow()
  })
  it('rejects duplicate retired progress and assessment keys', () => {
    const p = { ...progress, lessonId: 'retired-lesson' }
    const a = { ...assessment, lessonId: 'retired-lesson' }
    expect(() => validateAcademyBackup([p, p], [])).toThrow()
    expect(() => validateAcademyBackup([], [a, a])).toThrow()
  })
  it('keeps a partial failed historical attempt without inventing answers', () => {
    const a = { ...assessment, lessonId: 'retired-lesson', answers: {}, score: 0, total: 2, passed: false }
    expect(validateAcademyBackup([], [a]).assessments).toEqual([a])
  })
})
