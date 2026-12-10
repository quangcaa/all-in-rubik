export type MoveCount = { stm: number; etm: number }

const ROTATION = /^[xyz]/

/** Counts moves in a space-separated alg. STM ignores cube rotations; ETM counts every move token. */
export function moveCount(alg: string): MoveCount {
  const moves = alg.replace(/[()[\]]/g, ' ').split(/\s+/).filter(Boolean)
  const rotations = moves.filter((move) => ROTATION.test(move)).length
  return { stm: moves.length - rotations, etm: moves.length }
}
