import { createAlgProgress } from '@rubik/shared/formula/algProgress'
import type { LearnStatus } from '@rubik/shared/lib/types'
import { db } from '../../db/db'

export { AlgText } from '@rubik/shared/formula/AlgText'

export const FORMULA_STATUS_LABEL: Record<LearnStatus, string> = {
  unknown: 'Chưa học',
  learning: 'Đang học',
  learned: 'Đã thuộc',
}

export const { useAlgProgressMap, saveAlgProgress } = createAlgProgress(db)
