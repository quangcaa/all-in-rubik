import type { ReactNode } from 'react'
import { BluetoothIcon } from 'lucide-react'
import type { TimerInput } from '../../store/settings'
import { Badge } from './PuzzleIcon'

type Point = [number, number]

const LINE = '#111113'
const KEY = '#f4f4f5'
const pts = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')

// Keyboard: dark body, light keycaps and a blue spacebar (the key that starts/stops the timer).
function Keyboard() {
  const rows = [8.6, 13.4].flatMap((y) => [5.2, 9.6, 14, 18.4, 22.8].map((x) => [x, y] as Point))
  return (
    <g>
      <rect x={2} y={5.5} width={28} height={21} rx={3.2} fill={LINE} />
      {rows.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={4} height={3.6} rx={0.8} fill={KEY} />)}
      <rect x={5.2} y={18.2} width={4} height={3.6} rx={0.8} fill={KEY} />
      <rect x={9.6} y={18.2} width={12.8} height={3.6} rx={0.8} fill="#2563eb" />
      <rect x={22.8} y={18.2} width={4} height={3.6} rx={0.8} fill={KEY} />
    </g>
  )
}

// Isometric 3x3 with scrambled stickers, plus a Bluetooth badge.
const CUBE_COLORS = ['#f4f4f5', '#facc15', '#dc2626', '#f97316', '#2563eb', '#16a34a']
const FACES: { origin: Point; a: Point; b: Point }[] = [
  { origin: [16, 3], a: [11.3, 6.5], b: [-11.3, 6.5] },
  { origin: [4.7, 9.5], a: [11.3, 6.5], b: [0, 13] },
  { origin: [16, 16], a: [11.3, -6.5], b: [0, 13] },
]
function SmartCube() {
  const at = ({ origin, a, b }: typeof FACES[number], i: number, j: number): Point => [origin[0] + a[0] * i / 3 + b[0] * j / 3, origin[1] + a[1] * i / 3 + b[1] * j / 3]
  return (
    <g stroke={LINE} strokeLinejoin="round">
      {FACES.flatMap((face, f) => Array.from({ length: 9 }, (_, k) => {
        const i = k % 3, j = Math.floor(k / 3), n = f * 9 + k
        return <polygon key={n} strokeWidth={0.9} fill={CUBE_COLORS[(n * 7 + ((n * n) % 5) + 3) % CUBE_COLORS.length]}
          points={pts([at(face, i, j), at(face, i + 1, j), at(face, i + 1, j + 1), at(face, i, j + 1)])} />
      }))}
      <polygon points={pts([[16, 3], [27.3, 9.5], [27.3, 22.5], [16, 29], [4.7, 22.5], [4.7, 9.5]])} fill="none" strokeWidth={1.4} />
    </g>
  )
}

// Competition timer seen from the front: sloped dark body, two red hand pads and a green LCD.
function TimerBody({ lcd }: { lcd: ReactNode }) {
  return (
    <g strokeLinejoin="round">
      <path d="M1.5 24.5 5.4 11.2Q6 9.5 7.8 9.5h16.4q1.8 0 2.4 1.7l3.9 13.3z" fill={LINE} />
      <ellipse cx={7.4} cy={19.6} rx={3.6} ry={2.6} fill="#dc2626" />
      <ellipse cx={24.6} cy={19.6} rx={3.6} ry={2.6} fill="#dc2626" />
      <rect x={11.4} y={12.4} width={9.2} height={5} rx={0.9} fill="#a3e635" />
      <g fill={LINE}>{lcd}</g>
      <rect x={0.8} y={24.5} width={30.4} height={2.6} rx={1.3} fill="#2563eb" />
    </g>
  )
}
const LCD_DIGITS = <>
  <rect x={12.6} y={13.6} width={1.6} height={2.6} rx={0.3} />
  <rect x={15.2} y={16} width={0.7} height={0.7} />
  <rect x={16.6} y={13.6} width={1.6} height={2.6} rx={0.3} />
  <rect x={18.8} y={13.6} width={1.2} height={2.6} rx={0.3} />
</>

// Typing: an input field with a typed time and a blue caret.
function Typing() {
  return (
    <g>
      <rect x={2} y={7} width={28} height={18} rx={3.2} fill={KEY} stroke={LINE} strokeWidth={1.6} />
      <text x={5.2} y={20.2} fill={LINE} fontSize={10.5} fontWeight={700} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" letterSpacing={-0.4}>1.23</text>
      <rect x={25.2} y={10.6} width={1.9} height={10.8} rx={0.9} fill="#2563eb" />
    </g>
  )
}

const SHAPES: Record<TimerInput, ReactNode> = {
  timer: <Keyboard />,
  smartcube: <><SmartCube /><Badge icon={BluetoothIcon} /></>,
  smarttimer: <><TimerBody lcd={LCD_DIGITS} /><Badge icon={BluetoothIcon} /></>,
  stackmat: <TimerBody lcd={LCD_DIGITS} />,
  typing: <Typing />,
}

export function InputMethodIcon({ input, className }: { input: TimerInput; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false" data-input-method={input}>
      {SHAPES[input]}
    </svg>
  )
}
