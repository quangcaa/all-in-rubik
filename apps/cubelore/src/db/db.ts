import Dexie, { type EntityTable } from 'dexie'
import type { AcademyAssessment, AcademyProgress, AlgProgress } from '@rubik/shared/lib/types'
import type { PracticeAttempt } from '../features/trainer/practice'

export const db = new Dexie('cubelore') as Dexie & {
  algProgress: EntityTable<AlgProgress, 'caseId'>
  academyProgress: EntityTable<AcademyProgress, 'lessonId'>
  academyAssessments: EntityTable<AcademyAssessment, 'id'>
  practiceAttempts: EntityTable<PracticeAttempt, 'id'>
}

db.version(1).stores({
  algProgress: 'caseId, status',
  academyProgress: 'lessonId, status, updatedAt',
  academyAssessments: 'id, lessonId, createdAt',
})

db.version(2).stores({ practiceAttempts: 'id, createdAt' })

export const uid = () => crypto.randomUUID()
