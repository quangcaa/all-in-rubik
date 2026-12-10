import { expect, it } from 'vitest'
import { moveCount } from './moveCount'

it.each([
  ["R U R' U'", { stm: 4, etm: 4 }],
  ["(R U R' U') (R' F R2 U')", { stm: 8, etm: 8 }],
  ["y2 M2 U M U2 M' U M2", { stm: 7, etm: 8 }],
  ["x' R2 D2 R' U' R D2 R' U R' x", { stm: 9, etm: 11 }],
  ["r U R' U' r' F R F'", { stm: 8, etm: 8 }],
  ['  ', { stm: 0, etm: 0 }],
])('counts %s', (alg, expected) => {
  expect(moveCount(alg)).toEqual(expected)
})
