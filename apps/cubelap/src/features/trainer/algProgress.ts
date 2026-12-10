import { createAlgProgress } from '@rubik/shared/formula/algProgress'
import { db } from '../../db/db'

export const { useAlgProgressMap, saveAlgProgress } = createAlgProgress(db)
