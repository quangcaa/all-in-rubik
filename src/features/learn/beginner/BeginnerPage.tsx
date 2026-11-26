import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import { PlayIcon, RewindIcon } from '../../../components/layout/icons'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { BEGINNER_STEPS } from '../../../data/beginner'
import { LearnNav } from '../LearnNav'
import { AlgText } from '../shared'

const shortTitle = (title: string) => title.replace(/\s*\(.*\)$/, '')

export default function BeginnerPage() {
  const ref = useRef<TwistyCubeHandle>(null)
  const [alg, setAlg] = useState({ text: '', label: 'Pick an algorithm to watch it on the cube' })
  const [tempo, setTempo] = useState(1)
  const run = (text: string, label: string) => {
    setAlg({ text, label })
    requestAnimationFrame(() => ref.current?.play())
  }

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-col gap-2">
        <div className="eyebrow">Beginner method</div>
        <h1 className="learn-title">Layer by Layer — 7 steps</h1>
        <p className="learn-description">
          Hold the cube with white on the bottom and yellow on top. Work through the steps in order — each one builds on the previous.
        </p>
        <nav className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Lesson steps">
          {BEGINNER_STEPS.map((s) => <Button key={s.id} variant="outline" size="sm" asChild><a href={`#${s.id}`}>{s.step}. {shortTitle(s.title)}</a></Button>)}
        </nav>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="learn-surface flex flex-col gap-4 p-5 lg:sticky lg:top-6" aria-label="Lesson player">
          <div className="aspect-square overflow-hidden rounded-lg bg-muted/40">
            <TwistyCube ref={ref} alg={alg.text} tempoScale={tempo} background="none" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => ref.current?.play()}><PlayIcon data-icon="inline-start" />Play</Button>
            <Button variant="ghost" size="sm" onClick={() => ref.current?.jumpToStart()}><RewindIcon data-icon="inline-start" />Reset</Button>
            <NavbarDropdown label="Animation speed" value={String(tempo)} onChange={(value) => setTempo(Number(value))}
              options={[0.5, 1, 1.5, 2].map((value) => ({ value: String(value), label: `${value}×` }))} />
          </div>
          <div className="flex flex-col gap-2 rounded-lg bg-muted p-3" aria-live="polite">
            <p className="text-xs leading-relaxed text-muted-foreground">{alg.label}</p>
            <AlgText alg={alg.text || '—'} className="break-words text-sm" />
          </div>
          <nav className="hidden lg:block" aria-label="Lesson steps">
            <h2 className="eyebrow mb-2 px-3">Steps</h2>
            <div className="flex flex-col gap-1">
              {BEGINNER_STEPS.map((s) => <a key={s.id} href={`#${s.id}`} className="learn-group flex items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{s.step}</span>
                <span className="truncate">{shortTitle(s.title)}</span>
              </a>)}
            </div>
          </nav>
        </aside>
        <div className="flex min-w-0 flex-col gap-5">
          {BEGINNER_STEPS.map((step) => (
            <section key={step.id} id={step.id} className="learn-surface flex scroll-mt-6 flex-col gap-4 p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">{step.step}</span>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{step.title}</h2>
                  <p className="mt-1 text-sm text-primary">Goal: {step.goal}</p>
                </div>
              </div>
              <p className="text-sm leading-7 text-muted-foreground">{step.description}</p>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                {step.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
              {step.algs.length > 0 && <div className="flex flex-col gap-3">
                <h3 className="eyebrow">Algorithms</h3>
                {step.algs.map((a) => <div key={a.name + a.alg} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <h4 className="text-sm font-medium">{a.name}</h4>
                    <AlgText alg={a.alg} className="break-words text-sm" />
                    <p className="text-xs leading-relaxed text-muted-foreground">{a.when}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => run(a.alg, a.name)} aria-label={`Watch ${a.name} in 3D`}><PlayIcon data-icon="inline-start" />3D</Button>
                </div>)}
              </div>}
              {step.tips && <ul className="flex flex-col gap-2 border-l-2 border-primary/40 pl-4 text-xs leading-relaxed text-muted-foreground">
                {step.tips.map((t) => <li key={t}>{t}</li>)}
              </ul>}
            </section>
          ))}
        </div>
      </div>
      <footer className="learn-surface mt-6 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">Got your first solve? Move on to CFOP to bring your times under a minute.</p>
        <div className="flex gap-2">
          <Button asChild><Link to="/learn/f2l">Learn F2L</Link></Button>
          <Button asChild variant="outline"><Link to="/learn/oll">Browse OLL</Link></Button>
        </div>
      </footer>
    </div>
  )
}
