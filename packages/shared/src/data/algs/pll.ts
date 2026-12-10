import type { AlgCase } from './types'

/**
 * 21 trường hợp PLL (Permutation of Last Layer).
 * `setup` = nghịch đảo công thức đầu tiên.
 */
const cases: Omit<AlgCase, 'puzzle'>[] = [
  { id: 'pll-h', set: 'pll', name: "PLL H", group: "edges-only", algs: ["M2 U M2 U2 M2 U M2","M2 U' M2 U2 M2 U' M2"], setup: "M2' U' M2' U2' M2' U' M2'", stickering: 'PLL' },
  { id: 'pll-z', set: 'pll', name: "PLL Z", group: "edges-only", algs: ["M' U M2 U M2 U M' U2 M2","y M' U' M2 U' M2 U' M' U2 M2","y M2 U M2 U M' U2 M2 U2 M'","M2 U' M2 U' M' U2 M2 U2 M'"], setup: "M2' U2' M U' M2' U' M2' U' M", stickering: 'PLL' },
  { id: 'pll-ua', set: 'pll', name: "PLL Ua", group: "edges-only", algs: ["M2 U M U2 M' U M2","R U' R U R U R U' R' U' R2","y2 R2 U' R' U' R U R U R U' R"], setup: "M2' U' M U2' M' U' M2'", stickering: 'PLL' },
  { id: 'pll-ub', set: 'pll', name: "PLL Ub", group: "edges-only", algs: ["M2 U' M U2 M' U' M2","R2 U (R U R' U') R' U' R' U R'","y2 R' U R' U' R' U' (R' U R U) R2","y2 R' U R' U' R3 U' (R' U R U) R2"], setup: "M2' U M U2' M' U M2'", stickering: 'PLL' },
  { id: 'pll-aa', set: 'pll', name: "PLL Aa", group: "adjacent-corner-swap", algs: ["x L2 D2 L' U' L D2 L' U L'","y' x' L' U L' D2 L U' L' D2 L2","y x R' U R' D2 R U' R' D2 R2","y2 x' R2 D2 R' U' R D2 R' U R'"], setup: "L U' L D2' L' U L D2' L2' x'", stickering: 'PLL' },
  { id: 'pll-ab', set: 'pll', name: "PLL Ab", group: "adjacent-corner-swap", algs: ["x' L2 D2 L U L' D2 L U' L","y x L U' L D2 L' U L D2 L2","y2 x R2 D2 R U R' D2 R U' R","y' x' R U' R D2 R' U R D2 R2"], setup: "L' U L' D2' L U' L' D2' L2' x", stickering: 'PLL' },
  { id: 'pll-e', set: 'pll', name: "PLL E", group: "diagonal-corner-swap", algs: ["x' L' U L D' L' U' L D L' U' L D' L' U L D","x' R U' R' D R U R' D' R U R' D R U' R' D'"], setup: "D' L' U' L D L' U L D' L' U L D L' U' L x", stickering: 'PLL' },
  { id: 'pll-f', set: 'pll', name: "PLL F", group: "adjacent-corner-swap", algs: ["R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"], setup: "R' U' R U' R' U R U R2' F' R U R U' R' F U R", stickering: 'PLL' },
  { id: 'pll-ja', set: 'pll', name: "PLL Ja", group: "adjacent-corner-swap", algs: ["x R2 F R F' R U2 r' U r U2","y2 L' U' L F L' U' L U L F' L2 U L","y' R' U L' U2 R U' R' U2 R L"], setup: "U2' r' U' r U2' R' F R' F' R2' x'", stickering: 'PLL' },
  { id: 'pll-jb', set: 'pll', name: "PLL Jb", group: "adjacent-corner-swap", algs: ["R U R' F' R U R' U' R' F R2 U' R'"], setup: "R U R2' F' R U R U' R' F R U' R'", stickering: 'PLL' },
  { id: 'pll-ra', set: 'pll', name: "PLL Ra", group: "adjacent-corner-swap", algs: ["R U' R' U' R U R D R' U' R D' R' U2 R'","R U R' F' R U2 R' U2 R' F R U R U2 R'","y' L U2 L' U2 L F' L' U' L U L F L2"], setup: "R U2' R D R' U R D' R' U' R' U R U R'", stickering: 'PLL' },
  { id: 'pll-rb', set: 'pll', name: "PLL Rb", group: "adjacent-corner-swap", algs: ["R2 F R U R U' R' F' R U2 R' U2 R","y' R' U2 R U2 R' F R U R' U' R' F' R2","R' U2 R' D' R U' R' D R U R U' R' U' R"], setup: "R' U2' R U2' R' F R U R' U' R' F' R2'", stickering: 'PLL' },
  { id: 'pll-t', set: 'pll', name: "PLL T", group: "adjacent-corner-swap", algs: ["R U R' U' R' F R2 U' R' U' (R U R') F'"], setup: "F (R U R')' U R U R2' F' R U R U' R'", stickering: 'PLL' },
  { id: 'pll-y', set: 'pll', name: "PLL Y", group: "diagonal-corner-swap", algs: ["F R U' R' U' R U R' F' R U R' U' R' F R F'","F R' F R2 U' R' U' R U R' F' R U R' U' F'"], setup: "F R' F' R U R U' R' F R U' R' U R U R' F'", stickering: 'PLL' },
  { id: 'pll-v', set: 'pll', name: "PLL V", group: "diagonal-corner-swap", algs: ["R' U R' U' y R' F' R2 U' R' U R' F R F","R' U R' U' R D' R' D R' U D' R2 U' R2 D R2","z D' R2 D R2 U R' D' R U' R U R' D R U' z'","R U2 R' D R U' R U' R U R2 D R' U' R D2","x' R' F R F' U R U2 R' U' R U' R' U2 R U R' U'"], setup: "F' R' F' R U' R U R2' F R y' U R U' R", stickering: 'PLL' },
  { id: 'pll-na', set: 'pll', name: "PLL Na", group: "diagonal-corner-swap", algs: ["R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'","z U R' D R2 U' R D' U R' D R2 U' R D'"], setup: "R U R' U2' R U R2' F' R U R U' R' F R U' R' U' R U' R'", stickering: 'PLL' },
  { id: 'pll-nb', set: 'pll', name: "PLL Nb", group: "diagonal-corner-swap", algs: ["R' (U R U' R') F' U' F R U R' F R' F' R U' R","z D' R U' R2 D R' U D' R U' R2 D R' U"], setup: "R' U R' F R F' R U' R' F' U F (U R U' R')' R", stickering: 'PLL' },
  { id: 'pll-ga', set: 'pll', name: "PLL Ga", group: "adjacent-corner-swap", algs: ["R2 U R' U R' U' R U' R2 (U' D) R' U R D'","R2 u R' U R' U' R u' R2 y' R' U R"], setup: "D R' U' R (U' D)' R2' U R' U R U' R U' R2'", stickering: 'PLL' },
  { id: 'pll-gb', set: 'pll', name: "PLL Gb", group: "adjacent-corner-swap", algs: ["R' U' R (U D') R2 U R' U R U' R U' R2 D","y F' U' F R2 u R' U R U' R u' R2"], setup: "D' R2' U R' U R' U' R U' R2' (U D')' R' U R", stickering: 'PLL' },
  { id: 'pll-gc', set: 'pll', name: "PLL Gc", group: "adjacent-corner-swap", algs: ["R2 U' R U' R U R' U R2 (U D') R U' R' D","y2 R2 F2 R U2 R U2 R' F R U R' U' R' F R2","R2 u' R U' R U R' u R2 y R U' R'"], setup: "D' R U R' (U D')' R2' U' R U' R' U R' U R2'", stickering: 'PLL' },
  { id: 'pll-gd', set: 'pll', name: "PLL Gd", group: "adjacent-corner-swap", algs: ["R U R' (U' D) R2 U' R U' R' U R' U R2 D'","R U R' y' R2 u' R U' R' U R' u R2"], setup: "D R2' U' R U' R U R' U R2' (U' D)' R U' R'", stickering: 'PLL' },
]

export const PLL_CASES: AlgCase[] = cases.map((entry) => ({ ...entry, puzzle: '3x3' }))

export const PLL_GROUPS = [
  { id: "edges-only", name: "Edges only", description: "All corners are already placed; only the edges need permuting (H, Z, Ua, Ub)." },
  { id: "adjacent-corner-swap", name: "Adjacent corner swap", description: "Exactly two adjacent corners need to swap; the rest is an edge permutation." },
  { id: "diagonal-corner-swap", name: "Diagonal corner swap", description: "Exactly two diagonal corners need to swap." },
]
