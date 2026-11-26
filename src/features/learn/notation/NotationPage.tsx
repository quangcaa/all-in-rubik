import { useRef, useState } from 'react'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import { Button } from '../../../components/ui/button'
import { LearnNav } from '../LearnNav'

const BASIC = ['U', "U'", 'U2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'B', "B'", 'B2']
const WIDE = ['u', "u'", 'd', "d'", 'l', "l'", 'r', "r'", 'f', "f'", 'b', "b'"]
const SLICE = ['M', "M'", 'M2', 'E', "E'", 'E2', 'S', "S'", 'S2']
const ROTATION = ['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2']

const SECTIONS: { title: string; moves: string[]; note: string }[] = [
  { title: 'Face turns', moves: BASIC, note: 'A capital letter turns that face 90° clockwise as you look straight at it.' },
  { title: 'Wide moves', moves: WIDE, note: 'A lowercase letter turns the face together with the adjacent middle layer in the same direction.' },
  { title: 'Slice moves', moves: SLICE, note: 'M is the middle layer between L and R (same direction as L), E between U and D (same direction as D), S between F and B (same direction as F).' },
  { title: 'Whole-cube rotations', moves: ROTATION, note: 'Rotates the entire cube in space; the relative position of the pieces does not change.' },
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
  const rebuild = (next: string[]) => {
    setMoves(next)
    setBaseAlg(next.join(' '))
    setResetKey((k) => k + 1)
  }

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-col gap-2">
        <div className="eyebrow">Basics</div>
        <h1 className="learn-title">Cube notation</h1>
        <p className="learn-description">
          Tap a move to watch the cube turn. An apostrophe (<span className="font-mono">&apos;</span>) means counter-clockwise, and 2 means a half turn.
        </p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="learn-surface flex min-w-0 flex-col gap-4 p-5 lg:sticky lg:top-6" aria-label="Interactive cube">
          <div className="aspect-square overflow-hidden rounded-lg bg-muted/40">
            <TwistyCube key={resetKey} ref={ref} alg={baseAlg} background="none" />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => rebuild(moves.slice(0, -1))} disabled={!moves.length}>Undo</Button>
            <Button variant="ghost" size="sm" onClick={() => rebuild([])}>Reset</Button>
            <span className="ml-auto text-xs text-muted-foreground">{moves.length} moves</span>
          </div>
          <code className="max-h-32 min-h-12 overflow-auto whitespace-normal break-words rounded-lg bg-muted p-3 text-sm" aria-live="polite" aria-label="Move sequence">
            {moves.join(' ') || '—'}
          </code>
        </section>
        <div className="flex flex-col gap-4">
          {SECTIONS.map((section) => (
            <section key={section.title} className="learn-surface p-5 sm:p-6">
              <h2 className="text-base font-semibold">{section.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.note}</p>
              <div className="mt-4 grid grid-cols-6 gap-2">
                {section.moves.map((m) => <Button key={m} variant="outline" size="sm" onClick={() => apply(m)} aria-label={`Apply ${m}`}><code>{m}</code></Button>)}
              </div>
            </section>
          ))}
        </div>
      </div>
      <section className="learn-surface mt-6 flex flex-col gap-3 p-5 text-sm leading-relaxed text-muted-foreground sm:p-6">
        <h2 className="text-base font-semibold text-foreground">Grip and conventions</h2>
        <p><strong>U</strong> (Up) is the top face, <strong>D</strong> (Down) bottom, <strong>L</strong> (Left) left,{' '}<strong>R</strong> (Right) right, <strong>F</strong> (Front) front and <strong>B</strong> (Back) back.</p>
        <p>To decide which way is clockwise, always look straight at the face being turned. Throughout the Learn section, the cube is held with <strong>white on the bottom</strong> and <strong>yellow on top</strong>.</p>
        <p>Example: <span className="font-mono">R U R&apos; U&apos;</span> means turn the right face clockwise, then the top face clockwise, then the right face counter-clockwise, then the top face counter-clockwise.</p>
      </section>
    </div>
  )
}
