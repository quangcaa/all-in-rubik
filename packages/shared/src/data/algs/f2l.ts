import type { AlgCase } from './types'

/**
 * 41 trường hợp F2L cho slot trước-phải (FR).
 * Mỗi case được sinh & kiểm chứng tự động bằng cubing.js:
 * `solved.applyAlg(invert(alg))` cho ra đúng trạng thái case.
 */
const cases: Omit<AlgCase, 'puzzle'>[] = [
  { id: 'f2l-1', set: 'f2l', name: "F2L 1", group: "pair-in-u", algs: ["R U R'"], setup: "R U' R'", corner: "URF", edge: "UB", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-2', set: 'f2l', name: "F2L 2", group: "pair-in-u", algs: ["F' U' F"], setup: "F' U F", corner: "URF", edge: "UL", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-3', set: 'f2l', name: "F2L 3", group: "pair-in-u", algs: ["U R U' R'"], setup: "R U R' U'", corner: "URF", edge: "UR", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-4', set: 'f2l', name: "F2L 4", group: "pair-in-u", algs: ["U' F' U F"], setup: "F' U' F U", corner: "URF", edge: "UF", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-5', set: 'f2l', name: "F2L 5", group: "pair-in-u", algs: ["F' U F U2 R U R'"], setup: "R U' R' U2 F' U' F", corner: "URF", edge: "UF", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-6', set: 'f2l', name: "F2L 6", group: "pair-in-u", algs: ["U2 F' U' F R U R'"], setup: "R U' R' F' U F U2", corner: "URF", edge: "UL", cornerOri: 0, edgeOri: 0 },
  { id: 'f2l-7', set: 'f2l', name: "F2L 7", group: "pair-in-u", algs: ["U2 R U R' F' U' F"], setup: "F' U F R U' R' U2", corner: "URF", edge: "UB", cornerOri: 0, edgeOri: 1 },
  { id: 'f2l-8', set: 'f2l', name: "F2L 8", group: "pair-in-u", algs: ["R U2 R' U' R U R'"], setup: "R U' R' U R U2 R'", corner: "URF", edge: "UR", cornerOri: 0, edgeOri: 0 },
  { id: 'f2l-9', set: 'f2l', name: "F2L 9", group: "pair-in-u", algs: ["F' U2 F U F' U' F"], setup: "F' U F U' F' U2 F", corner: "URF", edge: "UF", cornerOri: 0, edgeOri: 1 },
  { id: 'f2l-10', set: 'f2l', name: "F2L 10", group: "pair-in-u", algs: ["R U' R' U2 F' U' F"], setup: "F' U F U2 R U R'", corner: "URF", edge: "UR", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-11', set: 'f2l', name: "F2L 11", group: "pair-in-u", algs: ["U R U2 R' U R U' R'"], setup: "R U R' U' R U2 R' U'", corner: "URF", edge: "UB", cornerOri: 0, edgeOri: 0 },
  { id: 'f2l-12', set: 'f2l', name: "F2L 12", group: "pair-in-u", algs: ["U F' U2 F U' R U R'"], setup: "R U' R' U F' U2 F U'", corner: "URF", edge: "UF", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-13', set: 'f2l', name: "F2L 13", group: "pair-in-u", algs: ["U' R U' R' U R U R'"], setup: "R U' R' U' R U R' U", corner: "URF", edge: "UR", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-14', set: 'f2l', name: "F2L 14", group: "pair-in-u", algs: ["U F' U F U' F' U' F"], setup: "F' U F U F' U' F U'", corner: "URF", edge: "UF", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-15', set: 'f2l', name: "F2L 15", group: "pair-in-u", algs: ["U F' U' F U2 F' U F"], setup: "F' U' F U2 F' U F U'", corner: "URF", edge: "UL", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-16', set: 'f2l', name: "F2L 16", group: "pair-in-u", algs: ["U F' U2 F U2 F' U F"], setup: "F' U' F U2 F' U2 F U'", corner: "URF", edge: "UB", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-17', set: 'f2l', name: "F2L 17", group: "pair-in-u", algs: ["U' R U R' U2 R U' R'"], setup: "R U R' U2 R U' R' U", corner: "URF", edge: "UB", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-18', set: 'f2l', name: "F2L 18", group: "pair-in-u", algs: ["U2 R U' R' U' R U R'"], setup: "R U' R' U R U R' U2", corner: "URF", edge: "UL", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-19', set: 'f2l', name: "F2L 19", group: "pair-in-u", algs: ["U F' U' F U' F' U' F"], setup: "F' U F U F' U F U'", corner: "URF", edge: "UB", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-20', set: 'f2l', name: "F2L 20", group: "pair-in-u", algs: ["U' R U2 R' U F' U' F"], setup: "F' U F U' R U2 R' U", corner: "URF", edge: "UR", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-21', set: 'f2l', name: "F2L 21", group: "pair-in-u", algs: ["U' F' U2 F U' F' U F"], setup: "F' U' F U F' U2 F U", corner: "URF", edge: "UL", cornerOri: 0, edgeOri: 1 },
  { id: 'f2l-22', set: 'f2l', name: "F2L 22", group: "pair-in-u", algs: ["U' R U2 R' U2 R U' R'"], setup: "R U R' U2 R U2 R' U", corner: "URF", edge: "UL", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-23', set: 'f2l', name: "F2L 23", group: "pair-in-u", algs: ["R U R' F' U F R U R'"], setup: "R U' R' F' U' F R U' R'", corner: "URF", edge: "UF", cornerOri: 0, edgeOri: 0 },
  { id: 'f2l-24', set: 'f2l', name: "F2L 24", group: "pair-in-u", algs: ["U' R U R' F' U2 F R U R'"], setup: "R U' R' F' U2 F R U' R' U", corner: "URF", edge: "UR", cornerOri: 0, edgeOri: 1 },
  { id: 'f2l-25', set: 'f2l', name: "F2L 25", group: "corner-in-slot", algs: ["R U2 R' F' U2 F"], setup: "F' U2 F R U2 R'", corner: "DFR", edge: "UF", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-26', set: 'f2l', name: "F2L 26", group: "corner-in-slot", algs: ["U F' U F R U R'"], setup: "R U' R' F' U' F U'", corner: "DFR", edge: "UF", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-27', set: 'f2l', name: "F2L 27", group: "corner-in-slot", algs: ["U' F' U2 F R U2 R'"], setup: "R U2 R' F' U2 F U", corner: "DFR", edge: "UF", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-28', set: 'f2l', name: "F2L 28", group: "corner-in-slot", algs: ["U2 R U' R' F' U' F"], setup: "F' U F R U R' U2", corner: "DFR", edge: "UF", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-29', set: 'f2l', name: "F2L 29", group: "corner-in-slot", algs: ["U2 F' U F U R U' R'"], setup: "R U R' U' F' U' F U2", corner: "DFR", edge: "UF", cornerOri: 0, edgeOri: 0 },
  { id: 'f2l-30', set: 'f2l', name: "F2L 30", group: "corner-in-slot", algs: ["U R U R' U' F' U' F"], setup: "F' U F U R U' R' U'", corner: "DFR", edge: "UF", cornerOri: 0, edgeOri: 1 },
  { id: 'f2l-31', set: 'f2l', name: "F2L 31", group: "edge-in-slot", algs: ["U' F' U2 F R U R'"], setup: "R U' R' F' U2 F U", corner: "URF", edge: "FR", cornerOri: 0, edgeOri: 1 },
  { id: 'f2l-32', set: 'f2l', name: "F2L 32", group: "edge-in-slot", algs: ["U' R U2 R' U R U R'"], setup: "R U' R' U' R U2 R' U", corner: "URF", edge: "FR", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-33', set: 'f2l', name: "F2L 33", group: "edge-in-slot", algs: ["U2 F' U' F U R U' R'"], setup: "R U R' U' F' U F U2", corner: "URF", edge: "FR", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-34', set: 'f2l', name: "F2L 34", group: "edge-in-slot", algs: ["U' R U' R' U2 R U' R'"], setup: "R U R' U2 R U R' U", corner: "URF", edge: "FR", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-35', set: 'f2l', name: "F2L 35", group: "edge-in-slot", algs: ["U2 R U' R' U' F' U' F"], setup: "F' U F U R U R' U2", corner: "URF", edge: "FR", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-36', set: 'f2l', name: "F2L 36", group: "edge-in-slot", algs: ["F' U' F U' R U' R' F' U' F"], setup: "F' U F R U R' U F' U F", corner: "URF", edge: "FR", cornerOri: 0, edgeOri: 0 },
  { id: 'f2l-37', set: 'f2l', name: "F2L 37", group: "both-in-slot", algs: ["F' U F R U' R' U2 R U R'"], setup: "R U' R' U2 R U R' F' U' F", corner: "DFR", edge: "FR", cornerOri: 1, edgeOri: 1 },
  { id: 'f2l-38', set: 'f2l', name: "F2L 38", group: "both-in-slot", algs: ["R U' R' F' U F U2 F' U' F"], setup: "F' U F U2 F' U' F R U R'", corner: "DFR", edge: "FR", cornerOri: 2, edgeOri: 1 },
  { id: 'f2l-39', set: 'f2l', name: "F2L 39", group: "both-in-slot", algs: ["R U' R' U R U2 R' U R U' R'"], setup: "R U R' U' R U2 R' U' R U R'", corner: "DFR", edge: "FR", cornerOri: 2, edgeOri: 0 },
  { id: 'f2l-40', set: 'f2l', name: "F2L 40", group: "both-in-slot", algs: ["R U' R' U' R U R' U2 R U' R'"], setup: "R U R' U2 R U' R' U R U R'", corner: "DFR", edge: "FR", cornerOri: 1, edgeOri: 0 },
  { id: 'f2l-41', set: 'f2l', name: "F2L 41", group: "both-in-slot", algs: ["F' U F U' R U2 R' U2 R U' R'"], setup: "R U R' U2 R U2 R' U F' U' F", corner: "DFR", edge: "FR", cornerOri: 0, edgeOri: 1 },
]

export const F2L_CASES: AlgCase[] = cases.map((entry) => ({ ...entry, puzzle: '3x3' }))

export const F2L_GROUPS = [
  { id: 'pair-in-u', name: 'Pair in the U layer', description: 'Both the corner and the edge are still in the U layer. Read the orientation, pair them up, then insert them into the slot.' },
  { id: 'corner-in-slot', name: 'Corner stuck in slot', description: 'The corner already sits in the slot but is twisted. Pull it out to the U layer, then solve it like a basic case.' },
  { id: 'edge-in-slot', name: 'Edge stuck in slot', description: 'The edge sits in the slot but is flipped or twisted. Pull it out first.' },
  { id: 'both-in-slot', name: 'Both stuck in slot', description: 'Corner and edge are both in the slot with the wrong orientation. Pull both out to the U layer and re-pair.' },
]
