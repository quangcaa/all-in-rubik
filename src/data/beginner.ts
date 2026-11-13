export interface BeginnerAlg {
  name: string
  alg: string
  /** Short explanation of when to use it */
  when: string
}

export interface BeginnerStep {
  id: string
  /** Step number 1..7 */
  step: number
  title: string
  goal: string
  description: string
  /** Key ideas to understand */
  points: string[]
  /** Algorithms / common cases */
  algs: BeginnerAlg[]
  tips?: string[]
}

/**
 * 7 steps of the Beginner (Layer-by-Layer) method for the 3x3.
 * Convention: white face on the bottom (D), yellow last layer on top (U).
 */
export const BEGINNER_STEPS: BeginnerStep[] = [
  {
    id: 'white-cross',
    step: 1,
    title: 'White Cross',
    goal: 'Build a white cross on the D face with every edge matching the centre of its side face.',
    description:
      'Bring the four white edges down to the D face. You are done when all four edges form a cross and the side colour of each edge matches the centre of the corresponding side face.',
    points: [
      'Start by finding the edges that contain white (an edge is a two-colour piece).',
      'Easiest approach for beginners: make the "daisy" — bring all four white edges up around the yellow centre, then turn each side face to match colours and flip the edge down to D.',
      'Once one edge is correct, do not break it while placing the remaining edges.',
    ],
    algs: [
      { name: 'Bring an edge down from the middle layer (right side)', alg: "R' D' R", when: 'The white edge sits in the middle layer with white facing outwards.' },
      { name: 'Flip an edge already in D but misoriented', alg: "F' U' R U", when: 'The white edge is in D but the white sticker faces down.' },
      { name: 'Bring an edge down from U', alg: 'F2', when: 'The white edge is in the U layer and already matches the front centre.' },
    ],
    tips: [
      'Look at all four faces, not just the white one.',
      'This step needs no fixed algorithm — just understand how to "flip" an edge down.',
    ],
  },
  {
    id: 'white-corners',
    step: 2,
    title: 'First Layer Corners',
    goal: 'Insert the four white corners into their correct spots on the D face to finish the first layer.',
    description:
      'For each white corner: place it in the correct "column" (between the two matching centres) in the U layer, then use the repeating algorithm to insert it into D. The standard trigger is R U R\' U\', repeated 1–3 times (sometimes 3–5) until the corner drops in.',
    points: [
      'A white corner has three colours. Find a corner containing white and read the other two colours to know which column it belongs to.',
      'Put the corner in U directly above its "home" slot.',
      'The white sticker must face outwards (R or F face) before you insert it.',
    ],
    algs: [
      { name: 'Insert — white facing right', alg: "R U R' U'", when: 'Corner in U with white facing right. Repeat until it drops in.' },
      { name: 'Insert — white facing front', alg: "F' U' F U", when: 'Corner in U with white facing front. Repeat until it drops in.' },
      { name: 'Insert — white facing up', alg: "R U2 R' U' R U R'", when: 'Corner in U with white facing up.' },
      { name: 'Take out a trapped corner', alg: "R U R'", when: 'The white corner is already in D but in the wrong slot or orientation.' },
    ],
    tips: ["Be patient with the R U R' U' trigger — it is the most important algorithm of the whole method."],
  },
  {
    id: 'second-layer',
    step: 3,
    title: 'Second Layer Edges',
    goal: 'Insert the four middle-layer edges into their correct slots.',
    description:
      'Find a middle-layer edge in the U layer (an edge with no yellow). Turn U until the front colour of the edge matches the front centre, forming a T. Then use one of the two algorithms to send the edge right or left.',
    points: [
      'A second-layer edge is any edge without yellow.',
      'Decide whether the edge goes right or left based on the colour on its U face.',
      'If an edge is already in the second layer but wrong, use the algorithm to kick it up to U and start again.',
    ],
    algs: [
      { name: 'Send the edge to the right', alg: "U R U' R' U' F' U F", when: 'The U colour of the edge matches the right centre.' },
      { name: 'Send the edge to the left', alg: "U' L' U L U F U' F'", when: 'The U colour of the edge matches the left centre.' },
      { name: 'Kick a wrong edge out of the second layer', alg: "U R U' R' U' F' U F", when: 'The edge is in the second layer but in the wrong slot or orientation — apply the algorithm to push it back to U.' },
    ],
  },
  {
    id: 'yellow-cross',
    step: 4,
    title: 'Yellow Cross (OLL Edges)',
    goal: 'Form the yellow cross on the U face.',
    description:
      'Only the four yellow edges matter here. There are four states: dot (zero edges), L-shape, line, or cross already done. One algorithm, repeated up to three times, solves all of them.',
    points: [
      'Dot: apply once → L-shape. L-shape: hold it in the top-left → apply once → line. Line: hold it horizontally → apply once → cross.',
      'After each application, turn U so the shape sits in the standard orientation before repeating.',
    ],
    algs: [{ name: 'Yellow cross algorithm', alg: "F R U R' U' F'", when: 'Repeat until the yellow cross appears.' }],
    tips: ['This is OLL 45 in the full OLL set.'],
  },
  {
    id: 'yellow-corners-orient',
    step: 5,
    title: 'Orient Yellow Corners (OLL Corners)',
    goal: 'Make the whole U face yellow — positions do not matter yet.',
    description:
      'Use Sune / Anti-Sune. Hold the cube so one correctly oriented yellow corner is at the front-left (or follow the case shape), then apply the algorithm to rotate the remaining corners.',
    points: [
      'There are seven corner-orientation cases; at beginner level you only need Sune and Anti-Sune, repeated.',
      'Hold the oriented corner at UFL (up-front-left), then apply Sune.',
    ],
    algs: [
      { name: 'Sune', alg: "R U R' U R U2 R'", when: 'One yellow corner is already oriented and three need twisting.' },
      { name: 'Anti-Sune', alg: "R U2 R' U' R U' R'", when: 'The mirrored case of Sune.' },
    ],
  },
  {
    id: 'yellow-corners-permute',
    step: 6,
    title: 'Permute Yellow Corners (PLL Corners)',
    goal: 'Move all four yellow corners into their correct positions (matching the side colours).',
    description:
      'Find one corner that is already in the right place (orientation is already solved, so only the two side colours matter). Hold that corner at the back-right (UBR), then apply the corner U-perm algorithm.',
    points: [
      'If no corner is correct, apply the algorithm once and look again.',
      'After this step all four corners are placed and only the yellow edges remain.',
    ],
    algs: [{ name: 'Cycle three corners', alg: "U R U' L' U R' U' L", when: 'Hold the correct corner at UBR.' }],
  },
  {
    id: 'yellow-edges-permute',
    step: 7,
    title: 'Permute Yellow Edges (PLL Edges)',
    goal: 'Finish the cube — put the four yellow edges in their correct positions.',
    description:
      'After step 6 only the yellow edges are misplaced. Use a U-perm (or H-perm / Z-perm if needed) to cycle three edges, repeating until the cube is solved.',
    points: [
      'If one face is already solved, hold it at the back (B), then apply the algorithm.',
      'If no face is solved, apply the algorithm once to create a solved face, then repeat.',
    ],
    algs: [
      { name: 'Ua-perm', alg: "M2 U M U2 M' U M2", when: 'Three edges cycle clockwise.' },
      { name: 'Ub-perm', alg: "M2 U' M U2 M' U' M2", when: 'Three edges cycle counter-clockwise.' },
      { name: 'H-perm', alg: 'M2 U M2 U2 M2 U M2', when: 'All four edges swap with the opposite edge.' },
    ],
    tips: ['Congratulations — that was the final step of the Beginner method!'],
  },
]
