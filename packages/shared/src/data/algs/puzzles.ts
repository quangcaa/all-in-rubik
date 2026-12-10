import type { PuzzleInfo } from './types'

export const PUZZLES: PuzzleInfo[] = [
  { id: '3x3', label: '3×3', cubingId: '3x3x3', llSVG: true, stickeringMask: true, no3D: false },
  { id: '2x2', label: '2×2', cubingId: '2x2x2', llSVG: true, stickeringMask: true, no3D: false },
  { id: '4x4', label: '4×4', cubingId: '4x4x4', llSVG: true, stickeringMask: true, no3D: false },
  { id: '5x5', label: '5×5', cubingId: '5x5x5', llSVG: false, stickeringMask: true, no3D: false },
  { id: '6x6', label: '6×6', cubingId: '6x6x6', llSVG: false, stickeringMask: true, no3D: false },
  { id: 'sq1', label: 'Square-1', cubingId: 'square1', llSVG: false, stickeringMask: false, no3D: true },
  { id: 'megaminx', label: 'Megaminx', cubingId: 'megaminx', llSVG: true, stickeringMask: true, no3D: false },
  { id: 'pyraminx', label: 'Pyraminx', cubingId: 'pyraminx', llSVG: false, stickeringMask: false, no3D: false },
  { id: 'skewb', label: 'Skewb', cubingId: 'skewb', llSVG: false, stickeringMask: false, no3D: false },
]

export function getPuzzle(id: string): PuzzleInfo | undefined {
  return PUZZLES.find((puzzle) => puzzle.id === id)
}
