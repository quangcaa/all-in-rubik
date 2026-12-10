import { useCallback, useEffect, useState } from 'react'
import { db, uid } from '../../db/db'
import type { AcademyAssessment, AcademyProgress } from '@rubik/shared/lib/types'
import { gradeLesson, type AcademyLesson } from './curriculum'

export async function loadAcademy() {
  const [progress, assessments] = await Promise.all([db.academyProgress.toArray(), db.academyAssessments.toArray()])
  return { progress, assessments }
}

export async function saveLessonDraft(lesson: AcademyLesson, answers: Record<string, number>) {
  const progress: AcademyProgress = { lessonId: lesson.id, contentVersion: lesson.version, status: 'learning', answers: { ...answers }, updatedAt: Date.now() }
  await db.academyProgress.put(progress)
  return progress
}

export async function assessLesson(lesson: AcademyLesson, answers: Record<string, number>) {
  const result = gradeLesson(lesson, answers)
  const createdAt = Date.now()
  const assessment: AcademyAssessment = { id: uid(), lessonId: lesson.id, contentVersion: lesson.version, answers: { ...answers }, ...result, createdAt }
  const progress: AcademyProgress = { lessonId: lesson.id, contentVersion: lesson.version, answers: { ...answers }, status: result.passed ? 'passed' : 'learning', updatedAt: createdAt }
  await db.transaction('rw', [db.academyProgress, db.academyAssessments], async () => {
    await db.academyAssessments.add(assessment)
    await db.academyProgress.put(progress)
  })
  return { progress, assessment }
}

export function useAcademy() {
  const [data, setData] = useState<{ progress: AcademyProgress[]; assessments: AcademyAssessment[] }>({ progress: [], assessments: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    loadAcademy().then((value) => { if (active) setData(value) }).catch(() => {
      if (active) setError('Không đọc được tiến độ trên thiết bị. Hãy thử lại; không xóa dữ liệu trình duyệt nếu chưa sao lưu.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])
  const retry = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision((v) => v + 1)
  }, [])
  return { ...data, loading, error, retry }
}
