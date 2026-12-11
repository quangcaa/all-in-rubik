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

function Skewb() {
  return (
    <g stroke={LINE} strokeWidth={1.1} strokeLinejoin="round">
      {cubeFaces('#f4f4f5', '#2563eb', '#f97316').map((face, index) => {
        const c = corners(face)
        const mid = c.map((p, i) => add(p, [(c[(i + 1) % 4][0] - p[0]), (c[(i + 1) % 4][1] - p[1])], 0.5))
        return <g key={index}><polygon points={pts(c)} fill={face.fill} strokeWidth={1.4} /><polygon points={pts(mid)} fill="none" /></g>
      })}
    </g>
  )
}

function Pyraminx() {
  const top: Point = [16, 3.5], left: Point = [3, 27], right: Point = [29, 27]
  const along = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const lines = [1 / 3, 2 / 3].flatMap((t) => [
    [along(top, left, t), along(top, right, t)],
    [along(left, top, t), along(left, right, t)],
    [along(right, top, t), along(right, left, t)],
  ])
  return (
    <g stroke={LINE} strokeLinejoin="round" strokeLinecap="round">
      <polygon points={pts([top, right, left])} fill="#16a34a" strokeWidth={1.4} />
      {lines.map(([p, q], i) => <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} strokeWidth={1.1} />)}
    </g>
  )
}

const polar = (radius: number, degrees: number, cx = 16, cy = 16.6): Point => {
  const r = (degrees - 90) * Math.PI / 180
  return [cx + radius * Math.cos(r), cy + radius * Math.sin(r)]
}

function Megaminx() {
  const outer = [0, 72, 144, 216, 288].map((d) => polar(13.5, d))
  const star = [0, 144, 288, 72, 216].map((d) => polar(13.5 * 1.2, d))
  return (
    <g stroke={LINE} strokeLinejoin="round">
      <clipPath id="puzzle-minx-clip"><polygon points={pts(outer)} /></clipPath>
      <polygon points={pts(outer)} fill="#9333ea" strokeWidth={1.4} />
      <polygon points={pts(star)} fill="none" strokeWidth={1.1} clipPath="url(#puzzle-minx-clip)" />
    </g>
  )
}

function SquareOne() {
  const edge = (degrees: number): Point => {
    const r = degrees * Math.PI / 180
    const t = 12.5 / Math.max(Math.abs(Math.cos(r)), Math.abs(Math.sin(r)))
    return [16 + t * Math.cos(r), 16 + t * Math.sin(r)]
  }
  return (
    <g stroke={LINE} strokeLinejoin="round" strokeLinecap="round">
      <rect x={3.5} y={3.5} width={25} height={25} rx={1.5} fill="#eab308" strokeWidth={1.4} />
      {[15, 75, 105, 165, 195, 255, 285, 345].map((d) => {
        const [x, y] = edge(d)
        return <line key={d} x1={16} y1={16} x2={x} y2={y} strokeWidth={1.1} />
      })}
    </g>
  )
}

function Clock() {
  const dials = [9, 16, 23].flatMap((y) => [9, 16, 23].map((x) => [x, y] as Point))
  return (
    <g stroke={LINE} strokeLinecap="round">
      <circle cx={16} cy={16} r={13.5} fill="#1d4ed8" strokeWidth={1.4} />
      {dials.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={2.7} fill="#f4f4f5" strokeWidth={0.8} />
          <line x1={x} y1={y} x2={x + (i % 3 - 1) * 1.4} y2={y - 1.6} strokeWidth={0.9} />
        </g>
      ))}
    </g>
  )
}

function Badge({ icon: Icon }: { icon: ComponentType<SVGProps<SVGSVGElement>> }) {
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
