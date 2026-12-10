import type { EventId } from './events'

export type Penalty = 'none' | '+2' | 'DNF'

export interface Session {
  id: string
  name: string
  event: EventId
  createdAt: number
  /** Thứ tự hiển thị */
  order: number
}

export interface Solve {
  id: string
  sessionId: string
  /** Thời gian thô (ms), chưa cộng phạt */
  time: number
  penalty: Penalty
  scramble: string
  createdAt: number
  comment?: string
  /** Chuỗi nước đi ghi từ smart cube */
  moves?: string
  /** Mốc thời gian (ms tính từ lúc bắt đầu) của từng nước trong `moves` */
  moveTimes?: number[]
}

export type AlgSetId = 'f2l' | 'oll' | 'pll'
export type LearnStatus = 'unknown' | 'learning' | 'learned'

export interface AlgProgress {
  caseId: string
  status: LearnStatus
  /** Chỉ số công thức người dùng chọn trong danh sách `algs` của case */
  chosenAlg: number
  /** Công thức tự nhập (ưu tiên hơn chosenAlg nếu có) */
  customAlg?: string
  /** Ca được đánh dấu sao trong danh mục */
  bookmarked?: boolean
}

export interface TrainerResult {
  id: string
  caseId: string
  time: number
  createdAt: number
  /** Chế độ nhận diện: trả lời đúng/sai */
  correct?: boolean
  mode: 'timed' | 'recognition'
}

export interface AcademyProgress {
  lessonId: string
  contentVersion: number
  status: 'learning' | 'passed'
  answers: Record<string, number>
  updatedAt: number
}

export interface AcademyAssessment {
  id: string
  lessonId: string
  contentVersion: number
  answers: Record<string, number>
  score: number
  total: number
  passed: boolean
  createdAt: number
}

export interface CubeLoreProgressFile {
  app: 'cubelore'
  version: 1
  exportedAt: number
  algProgress: AlgProgress[]
  academyProgress: AcademyProgress[]
  academyAssessments: AcademyAssessment[]
}
