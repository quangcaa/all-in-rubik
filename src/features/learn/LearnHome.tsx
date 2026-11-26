import { Link } from 'react-router-dom'
import { ALG_SETS, CASES } from '../../data/algs'
import { BEGINNER_STEPS } from '../../data/beginner'
import type { AlgSetId } from '../../lib/types'
import { LearnNav } from './LearnNav'
import { useAlgProgressMap } from './shared'

export default function LearnHome() {
  const progress = useAlgProgressMap()

  const learnedOf = (id: AlgSetId) => CASES[id].filter((c) => progress.get(c.id)?.status === 'learned').length
  const totalCases = ALG_SETS.reduce((n, s) => n + CASES[s.id].length, 0)
  const totalLearned = ALG_SETS.reduce((n, s) => n + learnedOf(s.id), 0)
  const overallPct = totalCases ? Math.round((totalLearned / totalCases) * 100) : 0

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow">Academy</div>
          <h1 className="learn-title mt-2">Learn Rubik</h1>
          <p className="learn-description mt-3">
            Start with the 7-step Beginner method, then move on to CFOP with a complete F2L, OLL and PLL library.
          </p>
        </div>
        <div className="min-w-48">
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-muted-foreground">Algorithms learned</span>
            <span className="metric font-semibold">
              {totalLearned}<span className="text-muted-foreground">/{totalCases}</span>
            </span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Algorithms learned"
            aria-valuemin={0}
            aria-valuemax={totalCases}
            aria-valuenow={totalLearned}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${overallPct}%` }} />
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-8">
        <Link to="/learn/beginner" className="learn-case-card block p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="eyebrow">Start here</div>
              <h2 className="mt-2 text-xl font-semibold">Beginner Method (Layer by Layer)</h2>
              <p className="mt-2 max-w-xl text-sm leading-7 text-muted-foreground">
                Seven steps from your first solve to a consistent finish, with algorithms and a 3D cube for every step.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {BEGINNER_STEPS.map((s) => (
                  <span
                    key={s.id}
                    className="flex size-6 items-center justify-center rounded-sm bg-muted text-xs font-semibold"
                    title={s.title}
                  >
                    {s.step}
                  </span>
                ))}
                <span className="ml-1 text-xs text-muted-foreground">7 steps</span>
              </div>
            </div>
            <span className="shrink-0 text-sm font-medium text-primary">
              Open guide <span aria-hidden>→</span>
            </span>
          </div>
        </Link>

        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">CFOP library</h2>
            <Link to="/trainer" className="text-sm text-primary hover:underline">Trainer →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {ALG_SETS.map((set) => {
              const total = CASES[set.id].length
              const learned = learnedOf(set.id)
              const pct = total ? Math.round((learned / total) * 100) : 0
              return (
                <Link key={set.id} to={`/learn/${set.id}`} className="learn-case-card flex flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-primary">{set.shortName}</h3>
                    <span className="text-xs text-muted-foreground">{total} cases</span>
                  </div>
                  <p className="min-h-12 text-sm leading-6 text-muted-foreground">{set.description}</p>
                  <div className="mt-auto flex flex-col gap-2 pt-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{learned}/{total} learned</span>
                      <span className="metric">{pct}%</span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link to="/learn/notation" className="learn-case-card flex items-start gap-4 p-5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
              <span className="font-mono text-sm font-semibold">R</span>
            </div>
            <div>
              <h2 className="font-semibold">Notation &amp; grip</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                Understand U, D, L, R, F, B, primes, doubles, wide/slice moves and whole-cube rotations. Try each move on a
                live cube.
              </p>
            </div>
          </Link>
          <Link to="/trainer" className="learn-case-card flex items-start gap-4 p-5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
              <span aria-hidden>◎</span>
            </div>
            <div>
              <h2 className="font-semibold">Recognition trainer</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                Get random cases, recognise them and apply the algorithm against the clock. See which cases are still slow.
              </p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}
