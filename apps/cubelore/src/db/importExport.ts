import type { AlgProgress, CubeLoreProgressFile } from '@rubik/shared/lib/types'
import { validateAcademyBackup } from '../features/learn/academyValidation'
import { validatePracticeAttempts, type PracticeAttempt } from '../features/trainer/practice'
import { db } from './db'

type CubeLoreBackup = CubeLoreProgressFile & { practiceAttempts?: PracticeAttempt[] }

function tables() {
  return [db.algProgress, db.academyProgress, db.academyAssessments, db.practiceAttempts]
}

export function exportProgress(): Promise<CubeLoreBackup> {
  return db.transaction('r', tables(), async () => {
    const [algProgress, academyProgress, academyAssessments, practiceAttempts] = await Promise.all([
      db.algProgress.toArray(), db.academyProgress.toArray(), db.academyAssessments.toArray(), db.practiceAttempts.toArray(),
    ])
    return { app: 'cubelore', version: 1, exportedAt: Date.now(), algProgress, academyProgress, academyAssessments,
      ...(practiceAttempts.length ? { practiceAttempts } : {}) }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validateFormulaProgress(raw: unknown): AlgProgress[] {
  if (!Array.isArray(raw)) throw new Error('Dữ liệu tiến độ công thức không hợp lệ.')
  const ids = new Set<string>()
  return raw.map((row: unknown) => {
    if (!isRecord(row)) throw new Error('Bản ghi tiến độ công thức không hợp lệ.')
    const { caseId, status, chosenAlg, customAlg, bookmarked } = row
    if (typeof caseId !== 'string' || !caseId.trim() || ids.has(caseId)
      || (status !== 'unknown' && status !== 'learning' && status !== 'learned')
      || typeof chosenAlg !== 'number' || !Number.isSafeInteger(chosenAlg) || chosenAlg < 0
      || (customAlg !== undefined && typeof customAlg !== 'string')
      || (bookmarked !== undefined && typeof bookmarked !== 'boolean')) {
      throw new Error('Bản ghi tiến độ công thức không hợp lệ.')
    }
    ids.add(caseId)
    return { caseId, status, chosenAlg, ...(customAlg === undefined ? {} : { customAlg }), ...(bookmarked ? { bookmarked } : {}) }
  })
}

export async function importProgress(text: string) {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Tệp không phải JSON hợp lệ.')
  }
  if (!isRecord(data) || (data.app !== 'cubelore' && data.app !== 'all-in-rubik')) {
    throw new Error('Chỉ hỗ trợ bản sao lưu CubeLore và All in Rubik v4.')
  }
  if (data.version !== (data.app === 'cubelore' ? 1 : 4)) {
    throw new Error('Phiên bản bản sao lưu không được hỗ trợ.')
  }
  const algProgress = validateFormulaProgress(data.algProgress)
  let academy: ReturnType<typeof validateAcademyBackup>
  try {
    academy = validateAcademyBackup(data.academyProgress, data.academyAssessments)
  } catch {
    throw new Error('Dữ liệu tiến độ Academy không hợp lệ.')
  }
  const attempts = data.app === 'cubelore' && data.practiceAttempts !== undefined ? validatePracticeAttempts(data.practiceAttempts) : []
  await db.transaction('rw', tables(), async () => {
    await db.algProgress.bulkPut(algProgress)
    await db.academyProgress.bulkPut(academy.progress)
    await db.academyAssessments.bulkPut(academy.assessments)
    await db.practiceAttempts.bulkPut(attempts)
  })
  return { formulas: algProgress.length, lessons: academy.progress.length, assessments: academy.assessments.length, attempts: attempts.length }
}
