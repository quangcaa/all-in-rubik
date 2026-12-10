import { memo } from 'react'
import type { PuzzleId } from '@rubik/shared/data/algs'
import { FormulaDiagram } from '@rubik/shared/formula/FormulaDiagram'

type Point = readonly [number, number]
const interpolate = ([x, y]: Point, [u, v]: Point, t: number): Point => [x + (u - x) * t, y + (v - y) * t]
const points = (vertices: readonly Point[]) => vertices.map(([x, y]) => `${x},${y}`).join(' ')
const FACES = [
  { fill: '#f6dc45', vertices: [[36, 5], [66, 20], [36, 35], [6, 20]] },
  { fill: '#34b77a', vertices: [[6, 20], [36, 35], [36, 68], [6, 53]] },
  { fill: '#e24848', vertices: [[36, 35], [66, 20], [66, 53], [36, 68]] },
] as const

function Cube({ size, shape }: { size: number; shape?: 'skewb' | 'sq1' }) {
  return <svg viewBox="0 0 72 72" focusable="false" aria-hidden="true">
    {FACES.map(({ fill, vertices: [a, b, c, d] }, face) => {
      const at = (x: number, y: number) => interpolate(interpolate(a, b, x), interpolate(d, c, x), y)
      const polygon = (vertices: readonly Point[], index: number, color: string = fill) => <polygon key={index} points={points(vertices)} fill={color} />
      if (shape === 'skewb') {
        const midpoints = [at(.5, 0), at(1, .5), at(.5, 1), at(0, .5)]
        return <g key={face}>{polygon(midpoints, 4)}{[a, b, c, d].map((corner, i) => polygon([midpoints[(i + 3) % 4], corner, midpoints[i]], i))}</g>
      }
      if (shape === 'sq1') {
        const cuts = [a, at(.37, 0), at(.63, 0), b, at(1, .37), at(1, .63), c, at(.63, 1), at(.37, 1), d, at(0, .63), at(0, .37)]
        const center = at(.5, .5)
        return <g key={face}>{face === 0
          ? [0, 1, 3, 4, 6, 7, 9, 10].map((i) => polygon(i % 3 === 0
            ? [center, cuts[(i + 11) % 12], cuts[i], cuts[i + 1]]
            : [center, cuts[i], cuts[i + 1]], i))
          : <>
            {[0, .66].flatMap((y, layer) => [0, .37, .63].map((x, col) => {
              const end = [.37, .63, 1][col]
              return polygon([at(x, y), at(end, y), at(end, y + .34), at(x, y + .34)], layer * 3 + col)
            }))}
            {[[0, face === 1 ? 1 : .63], [.63, 1]].slice(0, face === 1 ? 1 : 2).map(([x, end], i) => polygon([at(x, .34), at(end, .34), at(end, .66), at(x, .66)], i + 6, face === 1 ? '#2a9b68' : '#c33737'))}
          </>}
        </g>
      }
      return <g key={face}>{Array.from({ length: size * size }, (_, i) => {
        const x = (i % size) / size
        const y = Math.floor(i / size) / size
        const step = 1 / size
        return polygon([at(x, y), at(x + step, y), at(x + step, y + step), at(x, y + step)], i)
      })}</g>
    })}
  </svg>
}

function Pyraminx() {
  const apex = [36, 4] as const
  const ridge = [41, 68] as const
  const faces = [[[6, 56], '#f6dc45'], [[66, 52], '#34b77a']] as const
  return <svg viewBox="0 0 72 72" focusable="false" aria-hidden="true">
    {faces.map(([corner, fill]) => {
      const at = (u: number, v: number): Point => [
        apex[0] + (corner[0] - apex[0]) * u / 3 + (ridge[0] - apex[0]) * v / 3,
        apex[1] + (corner[1] - apex[1]) * u / 3 + (ridge[1] - apex[1]) * v / 3,
      ]
      return <g key={fill} fill={fill}>{[0, 1, 2].flatMap((u) => Array.from({ length: 3 - u }, (_, v) => <g key={`${u}-${v}`}>
        <polygon points={points([at(u, v), at(u + 1, v), at(u, v + 1)])} />
        {u + v < 2 && <polygon points={points([at(u + 1, v), at(u, v + 1), at(u + 1, v + 1)])} />}
      </g>))}</g>
    })}
  </svg>
}

export const PuzzleIllustration = memo(function PuzzleIllustration({ puzzle }: { puzzle: PuzzleId }) {
  return <span className="sc-puzzle-illustration" data-puzzle-art={puzzle} aria-hidden="true">
    {puzzle === 'pyraminx' ? <Pyraminx />
      : puzzle === 'megaminx' ? <FormulaDiagram puzzle={puzzle} setup="" lastLayer label="Megaminx đã giải" />
      : puzzle === 'sq1' || puzzle === 'skewb' ? <Cube size={0} shape={puzzle} />
      : <Cube size={Number(puzzle[0])} />}
  </span>
})
