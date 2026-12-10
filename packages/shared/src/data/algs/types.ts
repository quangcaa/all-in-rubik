import type { PuzzleID } from 'cubing/twisty'
import type { AlgSetId } from '../../lib/types'

export type PuzzleId = '3x3' | '2x2' | '4x4' | '5x5' | '6x6' | 'sq1' | 'megaminx' | 'pyraminx' | 'skewb'

export interface PuzzleInfo {
  id: PuzzleId
  label: string
  cubingId: PuzzleID
  llSVG: boolean
  stickeringMask: boolean
  no3D: boolean
}

/** Nhóm case trong một bộ công thức (vd: nhóm OLL "Dot", "T", "Fish"…) */
export interface AlgGroup {
  id: string
  name: string
  description?: string
}

export interface AlgCase {
  id: string
  set: AlgSetId
  puzzle: PuzzleId
  name: string
  /** id của AlgGroup */
  group: string
  /** Danh sách công thức, công thức đầu là mặc định */
  algs: string[]
  description?: string
  /** Mô tả cách nhận diện case */
  recognition?: string

  // ---- F2L ----
  /** Tên vị trí góc, vd "URF" hoặc "DFR" nếu đã ở trong slot */
  corner?: string
  /** Tên vị trí cạnh, vd "UL" hoặc "FR" nếu đã ở trong slot */
  edge?: string
  cornerOri?: number
  edgeOri?: number

  // ---- OLL / PLL ----
  /** Setup dựng ra trạng thái case từ cube đã giải */
  setup?: string
  /** Kiểu stickering gợi ý khi hiển thị 3D */
  stickering?: string
}

/** Thông tin một bộ công thức */
export interface AlgSetInfo {
  id: AlgSetId
  puzzle: PuzzleId
  name: string
  shortName: string
  description: string
  /** Số case (tính từ dữ liệu) */
  count: number
  color: string
}
