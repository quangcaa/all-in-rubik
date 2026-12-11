import type { ReactNode } from 'react'

type Point = [number, number]
export type TimerAction = 'fullscreen' | 'focus' | 'inspection' | 'settings'

const LINE = '#111113'
const LIGHT = '#f4f4f5'
const pts = (points: Point[]) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
const polar = (r: number, deg: number, cx = 16, cy = 16): Point => {
  const a = (deg - 90) * Math.PI / 180
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}

// Monitor with a blue screen and four white corner arrows pushing outwards.
function Fullscreen() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x={2} y={4} width={28} height={20} rx={3} fill={LINE} />
      <rect x={4.4} y={6.4} width={23.2} height={15.2} rx={1.4} fill="#2563eb" />
      <path d="M13 26.5h6M16 24v2.5" stroke={LINE} strokeWidth={2} fill="none" />
      <path d="M7 12.2V9.4h2.8M25 12.2V9.4h-2.8M7 15.8v2.8h2.8M25 15.8v2.8h-2.8" stroke={LIGHT} strokeWidth={1.8} fill="none" />
    </g>
  )
}

// Archery target: red/white rings with a dark bullseye.
function Focus() {
  return (
    <g stroke={LINE} strokeWidth={1.4}>
      <circle cx={16} cy={16} r={13.5} fill="#dc2626" />
      <circle cx={16} cy={16} r={9.6} fill={LIGHT} />
      <circle cx={16} cy={16} r={5.7} fill="#dc2626" />
      <circle cx={16} cy={16} r={2} fill={LINE} strokeWidth={0} />
    </g>
  )
}

// Stopwatch with the 15-second inspection window highlighted in amber.
function Inspection() {
  const [x1, y1] = polar(10.2, 0, 16, 18), [x2, y2] = polar(10.2, 90, 16, 18)
  const tick = (deg: number) => { const a = polar(10.2, deg, 16, 18), b = polar(8.6, deg, 16, 18); return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}` }
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x={13.4} y={1.8} width={5.2} height={3} rx={1} fill={LINE} />
      <rect x={15} y={4} width={2} height={2.6} fill={LINE} />
      <path d="m24.6 7.4 2-2" stroke={LINE} strokeWidth={2.2} />
      <circle cx={16} cy={18} r={12.2} fill={LINE} />
      <circle cx={16} cy={18} r={10.2} fill={LIGHT} />
      <path d={`M16 18L${x1} ${y1}A10.2 10.2 0 0 1 ${x2} ${y2}z`} fill="#f59e0b" />
      <path d={[0, 90, 180, 270].map(tick).join('')} stroke={LINE} strokeWidth={1.3} />
      <path d={`M16 18L${polar(7.4, 90, 16, 18).join(' ')}`} stroke="#dc2626" strokeWidth={1.8} />
      <circle cx={16} cy={18} r={1.6} fill={LINE} />
    </g>
  )
}

// Gear: dark toothed body with a blue hub.
function Settings() {
  const teeth = 8
  const outline: Point[] = []
  for (let i = 0; i < teeth; i++) {
    const c = i * 360 / teeth
    outline.push(polar(10.4, c - 17), polar(13.8, c - 9), polar(13.8, c + 9), polar(10.4, c + 17))
  }
  return (
    <g strokeLinejoin="round">
      <polygon points={pts(outline)} fill={LINE} stroke={LINE} strokeWidth={1.2} />
      <circle cx={16} cy={16} r={6.4} fill={LIGHT} />
      <circle cx={16} cy={16} r={3.6} fill="#2563eb" />
    </g>
  )
}

const SHAPES: Record<TimerAction, ReactNode> = {
  fullscreen: <Fullscreen />,
  focus: <Focus />,
  inspection: <Inspection />,
  settings: <Settings />,
}

export function TimerActionIcon({ action, className }: { action: TimerAction; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false" data-timer-action={action}>
      {SHAPES[action]}
    </svg>
  )
}
