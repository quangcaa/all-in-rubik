import type { ComponentType, SVGProps } from 'react'
import { CircleHelpIcon, EyeOffIcon, HandIcon, PenLineIcon } from 'lucide-react'
import type { EventId } from '@rubik/shared/lib/events'

type Point = [number, number]
type Face = { origin: Point; a: Point; b: Point; fill: string }

const LINE = '#111113'
const add = ([x, y]: Point, [dx, dy]: Point, t = 1): Point => [x + dx * t, y + dy * t]
const pts = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')

// Isometric cube: top, left and right faces sharing the centre vertex (16,16).
const cubeFaces = (top: string, left: string, right: string): Face[] => [
  { origin: [16, 3], a: [11.3, 6.5], b: [-11.3, 6.5], fill: top },
  { origin: [4.7, 9.5], a: [11.3, 6.5], b: [0, 13], fill: left },
  { origin: [16, 16], a: [11.3, -6.5], b: [0, 13], fill: right },
]

const corners = ({ origin, a, b }: Face): Point[] => [origin, add(origin, a), add(add(origin, a), b), add(origin, b)]

const STICKERS = ['#f4f4f5', '#facc15', '#dc2626', '#f97316', '#2563eb', '#16a34a']

// Front view of an NxN face: dark body with spaced, rounded stickers so every layer stays countable at icon size.
function FlatCube({ cols, rows = cols, colors }: { cols: number[]; rows?: number[]; colors?: string[] }) {
  const n = Math.max(cols.length, rows.length)
  const gap = n <= 3 ? 1.4 : n <= 5 ? 1.05 : 0.8
  const inner = 26 - gap * 2
  const span = (sizes: number[]) => {
    const unit = (inner - gap * (sizes.length - 1)) / sizes.reduce((a, b) => a + b, 0)
    let at = 3 + gap
    return sizes.map((size) => { const from = at; at += size * unit + gap; return [from, size * unit] as const })
  }
  const xs = span(cols), ys = span(rows)
  return (
    <g>
      <rect x={3} y={3} width={26} height={26} rx={3.2} fill={LINE} />
      {ys.flatMap(([y, h], r) => xs.map(([x, w], c) => (
        <rect key={`${r}-${c}`} x={x} y={y} width={w} height={h} rx={Math.min(w, h) * 0.2}
          fill={colors?.[(r * cols.length + c) % colors.length] ?? STICKERS[(r * 5 + c * 2 + r * c) % STICKERS.length]} />
      )))}
    </g>
  )
}

const even = (n: number) => Array.from({ length: n }, () => 1)

// Deterministic "scrambled" sticker colour so every icon looks mid-solve instead of solved.
const mix = (palette: string[], i: number) => palette[(i * 7 + ((i * i) % 5) + 3) % palette.length]
const SKEWB = ['#f4f4f5', '#facc15', '#dc2626', '#f97316', '#2563eb', '#16a34a']
const PYRA = ['#16a34a', '#dc2626', '#2563eb', '#facc15']
const MINX = ['#9333ea', '#f4f4f5', '#facc15', '#dc2626', '#16a34a', '#2563eb', '#f97316', '#ec4899']
const SQ1 = ['#dc2626', '#f97316', '#2563eb', '#16a34a', '#facc15', '#f4f4f5']

function Skewb() {
  return (
    <g stroke={LINE} strokeWidth={1.1} strokeLinejoin="round">
      {cubeFaces('', '', '').map((face, index) => {
        const c = corners(face)
        const mid = c.map((p, i) => add(p, [(c[(i + 1) % 4][0] - p[0]), (c[(i + 1) % 4][1] - p[1])], 0.5))
        return (
          <g key={index}>
            {c.map((p, i) => <polygon key={i} points={pts([p, mid[i], mid[(i + 3) % 4]])} fill={mix(SKEWB, index * 5 + i)} />)}
            <polygon points={pts(mid)} fill={mix(SKEWB, index * 5 + 4)} />
            <polygon points={pts(c)} fill="none" strokeWidth={1.4} />
          </g>
        )
      })}
    </g>
  )
}

function Pyraminx() {
  const top: Point = [16, 3.5], left: Point = [3, 27], right: Point = [29, 27]
  const at = (i: number, j: number): Point => [
    top[0] + (left[0] - top[0]) * i / 3 + (right[0] - left[0]) * j / 3,
    top[1] + (left[1] - top[1]) * i / 3 + (right[1] - left[1]) * j / 3,
  ]
  const tris: Point[][] = []
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j <= i; j++) tris.push([at(i, j), at(i + 1, j), at(i + 1, j + 1)])
    for (let j = 0; j < i; j++) tris.push([at(i, j), at(i, j + 1), at(i + 1, j + 1)])
  }
  return (
    <g stroke={LINE} strokeLinejoin="round">
      {tris.map((t, i) => <polygon key={i} points={pts(t)} fill={mix(PYRA, i)} strokeWidth={1.1} />)}
      <polygon points={pts([top, right, left])} fill="none" strokeWidth={1.4} />
    </g>
  )
}

const polar = (radius: number, degrees: number, cx = 16, cy = 16.6): Point => {
  const r = (degrees - 90) * Math.PI / 180
  return [cx + radius * Math.cos(r), cy + radius * Math.sin(r)]
}

function Megaminx() {
  const outer = [0, 72, 144, 216, 288].map((d) => polar(13.5, d))
  const tip = (d: number) => polar(13.5 * 1.2, d)
  const inner = (d: number) => polar(13.5 * 1.2 * Math.cos(72 * Math.PI / 180) / Math.cos(36 * Math.PI / 180), d)
  const pieces = [0, 72, 144, 216, 288].flatMap((d) => [
    [tip(d), inner(d + 36), inner(d - 36)],
    [inner(d + 36), tip(d), polar(30, d + 36), tip(d + 72)],
  ])
  return (
    <g stroke={LINE} strokeLinejoin="round">
      <clipPath id="puzzle-minx-clip"><polygon points={pts(outer)} /></clipPath>
      <g clipPath="url(#puzzle-minx-clip)" strokeWidth={1.1}>
        {pieces.map((piece, i) => <polygon key={i} points={pts(piece)} fill={mix(MINX, i + 1)} />)}
        <polygon points={pts([36, 108, 180, 252, 324].map(inner))} fill={MINX[0]} />
      </g>
      <polygon points={pts(outer)} fill="none" strokeWidth={1.4} />
    </g>
  )
}

function SquareOne() {
  const cuts = [15, 75, 105, 165, 195, 255, 285, 345]
  const far = (degrees: number): Point => [16 + 30 * Math.cos(degrees * Math.PI / 180), 16 + 30 * Math.sin(degrees * Math.PI / 180)]
  return (
    <g stroke={LINE} strokeLinejoin="round">
      <clipPath id="puzzle-sq1-clip"><rect x={3.5} y={3.5} width={25} height={25} rx={1.5} /></clipPath>
      <g clipPath="url(#puzzle-sq1-clip)" strokeWidth={1.1}>
        {cuts.map((from, i) => {
          const to = i === cuts.length - 1 ? cuts[0] + 360 : cuts[i + 1]
          return <polygon key={from} points={pts([[16, 16], far(from), far((from + to) / 2), far(to)])} fill={mix(SQ1, i)} />
        })}
      </g>
      <rect x={3.5} y={3.5} width={25} height={25} rx={1.5} fill="none" strokeWidth={1.4} />
    </g>
  )
}

function Clock() {
  const dials = [9, 16, 23].flatMap((y) => [9, 16, 23].map((x) => [x, y] as Point))
  return (
    <g stroke={LINE} strokeLinecap="round">
      <circle cx={16} cy={16} r={13.5} fill="#1d4ed8" strokeWidth={1.4} />
      {dials.map(([x, y], i) => {
        const a = ((i * 5 + ((i * i) % 7)) % 12) * Math.PI / 6
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={2.7} fill="#f4f4f5" strokeWidth={0.8} />
            <line x1={x} y1={y} x2={x + Math.sin(a) * 1.8} y2={y - Math.cos(a) * 1.8} strokeWidth={0.9} />
          </g>
        )
      })}
    </g>
  )
}

export function Badge({ icon: Icon }: { icon: ComponentType<SVGProps<SVGSVGElement>> }) {
  return (
    <g>
      <circle cx={25} cy={25} r={6.6} style={{ fill: 'var(--app-ink)', stroke: 'var(--app-surface)' }} strokeWidth={1.5} />
      <g transform="translate(21.4 21.4) scale(0.3)">
        <Icon strokeWidth={2.75} style={{ width: 24, height: 24, overflow: 'visible', color: 'var(--app-surface)' }} />
      </g>
    </g>
  )
}

const MIRROR = ['#f2d16b', '#e3bd4a', '#c9a227']

function shape(event: EventId) {
  switch (event) {
    case '222': case '222oh': return <FlatCube cols={even(2)} />
    case '444': case '444bf': return <FlatCube cols={even(4)} />
    case '555': case '555bf': return <FlatCube cols={even(5)} />
    case '666': return <FlatCube cols={even(6)} />
    case '777': return <FlatCube cols={even(7)} />
    case '333mirror': return <FlatCube cols={[0.7, 1.1, 1.5]} rows={[1.5, 1, 0.7]} colors={MIRROR} />
    case 'pyram': return <Pyraminx />
    case 'minx': return <Megaminx />
    case 'skewb': return <Skewb />
    case 'sq1': return <SquareOne />
    case 'clock': return <Clock />
    case 'other': return <>
      <polygon points={pts([[16, 3], [27.3, 9.5], [27.3, 22.5], [16, 29], [4.7, 22.5], [4.7, 9.5]])} fill="none" stroke="currentColor" strokeWidth={1.4} strokeDasharray="2.5 2.5" strokeLinejoin="round" />
      <g transform="translate(9 9) scale(0.5833)">
        <CircleHelpIcon strokeWidth={2.2} style={{ width: 24, height: 24, overflow: 'visible' }} />
      </g>
    </>
    default: return <FlatCube cols={even(3)} />
  }
}

const BADGES: Partial<Record<EventId, ComponentType<SVGProps<SVGSVGElement>>>> = {
  '222oh': HandIcon, '333oh': HandIcon,
  '333bf': EyeOffIcon, '444bf': EyeOffIcon, '555bf': EyeOffIcon, '333mbf': EyeOffIcon,
  '333fm': PenLineIcon,
}

export function PuzzleIcon({ event, className }: { event: EventId; className?: string }) {
  const badge = BADGES[event]
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false" data-puzzle={event}>
      {shape(event)}
      {badge && <Badge icon={badge} />}
    </svg>
  )
}
