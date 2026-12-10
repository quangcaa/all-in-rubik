import type { AcademyAssessment, AcademyProgress } from '@rubik/shared/lib/types'
import { gradeLesson, lessonById } from './curriculum'

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
}
function timestamp(value: unknown) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 8.64e15 }
function identifier(value: unknown): value is string { return typeof value === 'string' && !!value.trim() }
function invalid(): never { throw new Error('Invalid Academy backup record.') }

function validateCommon(value: unknown) {
  if (!record(value) || !identifier(value.lessonId) || !Number.isSafeInteger(value.contentVersion) || Number(value.contentVersion) < 1 || !record(value.answers)) return invalid()
  const current = lessonById(value.lessonId)
  const lesson = current?.version === value.contentVersion ? current : undefined
  for (const [id, answer] of Object.entries(value.answers)) {
    if (!identifier(id) || ['__proto__', 'constructor', 'prototype'].includes(id) || typeof answer !== 'number' || !Number.isSafeInteger(answer) || answer < 0) return invalid()
    if (lesson) {
      const question = lesson.questions.find((q) => q.id === id)
      if (!question || answer >= question.options.length) return invalid()
    }
  }
  return { value, lesson, answers: value.answers as Record<string, number> }
}

export function validateAcademyBackup(rawProgress: unknown, rawAssessments: unknown): { progress: AcademyProgress[]; assessments: AcademyAssessment[] } {
  if (!Array.isArray(rawProgress) || !Array.isArray(rawAssessments)) return invalid()
  const lessons = new Set<string>()
  const ids = new Set<string>()
  const progress = rawProgress.map((raw): AcademyProgress => {
    const { value, lesson, answers } = validateCommon(raw)
    const lessonId = value.lessonId as string
    if (lessons.has(lessonId) || !timestamp(value.updatedAt) || (value.status !== 'learning' && value.status !== 'passed')) return invalid()
    if (lesson && value.status === 'passed' && !gradeLesson(lesson, answers).passed) return invalid()
    lessons.add(lessonId)
    return { lessonId, contentVersion: value.contentVersion as number, answers: { ...answers }, status: value.status, updatedAt: value.updatedAt as number }
  })
  const assessments = rawAssessments.map((raw): AcademyAssessment => {
    const { value, lesson, answers } = validateCommon(raw)
    if (!identifier(value.id) || ids.has(value.id) || !timestamp(value.createdAt) || !Number.isSafeInteger(value.score) || !Number.isSafeInteger(value.total) || Number(value.score) < 0 || Number(value.total) < 1 || Number(value.score) > Number(value.total) || typeof value.passed !== 'boolean' || value.passed !== (value.score === value.total) || Object.keys(answers).length > Number(value.total) || Number(value.score) > Object.keys(answers).length) return invalid()
    if (lesson) {
      const grade = gradeLesson(lesson, answers)
      if (value.score !== grade.score || value.total !== grade.total || value.passed !== grade.passed) return invalid()
    }
    ids.add(value.id)
    return { id: value.id, lessonId: value.lessonId as string, contentVersion: value.contentVersion as number, answers: { ...answers }, score: value.score as number, total: value.total as number, passed: value.passed, createdAt: value.createdAt as number }
  })
  return { progress, assessments }
}
