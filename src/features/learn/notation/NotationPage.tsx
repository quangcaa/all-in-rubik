import { useRef, useState } from 'react'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import { LearnNav } from '../LearnNav'

const BASIC = ['U', "U'", 'U2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'B', "B'", 'B2']
const WIDE = ['u', "u'", 'd', "d'", 'l', "l'", 'r', "r'", 'f', "f'", 'b', "b'"]
const SLICE = ['M', "M'", 'M2', 'E', "E'", 'E2', 'S', "S'", 'S2']
const ROTATION = ['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2']

const SECTIONS: { title: string; moves: string[]; note: string }[] = [
  {
    title: 'Face turns',
    moves: BASIC,
    note: 'A capital letter turns that face 90° clockwise as you look straight at it.',
  },
  {
    title: 'Wide moves',
    moves: WIDE,
    note: 'A lowercase letter turns the face together with the adjacent middle layer in the same direction.',
  },
  {
    title: 'Slice moves',
    moves: SLICE,
    note: 'M is the middle layer between L and R (same direction as L), E between U and D (same direction as D), S between F and B (same direction as F).',
  },
  {
    title: 'Whole-cube rotations',
    moves: ROTATION,
    note: 'Rotates the entire cube in space; the relative position of the pieces does not change.',
  },
]

export default function NotationPage() {
  const ref = useRef<TwistyCubeHandle>(null)
  const [moves, setMoves] = useState<string[]>([])
  const [baseAlg, setBaseAlg] = useState('')
  const [resetKey, setResetKey] = useState(0)

  const apply = (m: string) => {
    ref.current?.addMove(m)
    setMoves((prev) => [...prev, m])
  }

  /** Rebuild the cube from a move list (used for undo / reset) */
  const rebuild = (next: string[]) => {
    setMoves(next)
    setBaseAlg(next.join(' '))
    setResetKey((k) => k + 1)
  }

  return (
    <div className="mx-auto max-w-6xl p-4">
      <LearnNav />

      <header className="mt-5 space-y-2">
        <div className="eyebrow">Basics</div>
        <h1 className="text-2xl font-bold tracking-tight">Cube notation</h1>
        <p className="max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Tap a move to watch the cube turn. An apostrophe (
          <span className="font-mono">&apos;</span>) means counter-clockwise, and 2 means a half turn.
        </p>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="card space-y-2 lg:sticky lg:top-4">
          <div className="aspect-square w-full overflow-hidden rounded-lg bg-slate-50 dark:bg-slate-950">
            <TwistyCube key={resetKey} ref={ref} alg={baseAlg} background="none" />
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-ghost" onClick={() => rebuild(moves.slice(0, -1))} disabled={!moves.length}>
              Undo
            </button>
            <button className="btn-ghost" onClick={() => rebuild([])}>
              Reset
            </button>
            <code className="ml-auto min-h-6 flex-1 truncate rounded-md bg-slate-100 px-2 py-1 text-right font-mono text-sm dark:bg-slate-800">
              {moves.join(' ') || '—'}
            </code>
          </div>
        </div>

        <div className="space-y-3">
          {SECTIONS.map((section) => (
            <div key={section.title} className="card">
              <h2 className="font-semibold">{section.title}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{section.note}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {section.moves.map((m) => (
                  <button
                    key={m}
                    onClick={() => apply(m)}
                    className="rounded-md border border-slate-300 px-2.5 py-1 font-mono text-sm transition-colors hover:border-indigo-500 hover:bg-indigo-50 dark:border-slate-700 dark:hover:border-indigo-400 dark:hover:bg-indigo-950"
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Grip and conventions</h2>
        <p>
          <strong>U</strong> (Up) is the top face, <strong>D</strong> (Down) bottom, <strong>L</strong> (Left) left,{' '}
          <strong>R</strong> (Right) right, <strong>F</strong> (Front) front and <strong>B</strong> (Back) back.
        </p>
        <p>
          To decide which way is clockwise, always look straight at the face being turned. Throughout the Learn section,
          the cube is held with <strong>white on the bottom</strong> and <strong>yellow on top</strong>.
        </p>
        <p>
          Example: <span className="font-mono">R U R&apos; U&apos;</span> means turn the right face clockwise, then the top
          face clockwise, then the right face counter-clockwise, then the top face counter-clockwise.
        </p>
      </div>
    </div>
  )
}
