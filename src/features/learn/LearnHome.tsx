import { Link } from 'react-router-dom'
import { ALG_SETS, CASES } from '../../data/algs'
import { BEGINNER_STEPS } from '../../data/beginner'
import type { AlgSetId } from '../../lib/types'
import { LearnNav } from './LearnNav'
import { useAlgProgressMap } from './shared'

const SET_STYLE: Record<AlgSetId, { text: string; bar: string; soft: string; hover: string }> = {
  f2l: {
    text: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500',
    soft: 'bg-emerald-50 dark:bg-emerald-500/10',
    hover: 'hover:border-emerald-400 dark:hover:border-emerald-500/60',
  },
  oll: {
    text: 'text-sky-600 dark:text-sky-400',
    bar: 'bg-sky-500',
    soft: 'bg-sky-50 dark:bg-sky-500/10',
    hover: 'hover:border-sky-400 dark:hover:border-sky-500/60',
  },
  pll: {
    text: 'text-violet-600 dark:text-violet-400',
    bar: 'bg-violet-500',
    soft: 'bg-violet-50 dark:bg-violet-500/10',
    hover: 'hover:border-violet-400 dark:hover:border-violet-500/60',
  },
}

export default function LearnHome() {
  const progress = useAlgProgressMap()

  const learnedOf = (id: AlgSetId) => CASES[id].filter((c) => progress.get(c.id)?.status === 'learned').length
  const totalCases = ALG_SETS.reduce((n, s) => n + CASES[s.id].length, 0)
  const totalLearned = ALG_SETS.reduce((n, s) => n + learnedOf(s.id), 0)
  const overallPct = totalCases ? Math.round((totalLearned / totalCases) * 100) : 0

  return (
    <div className="mx-auto max-w-5xl p-4">
      <LearnNav />

      <div className="mt-6 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Academy</div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Learn Rubik</h1>
            <p className="mt-1 max-w-xl text-sm text-slate-500 dark:text-slate-400">
              Start with the 7-step Beginner method, then move on to CFOP with a complete F2L, OLL and PLL library.
            </p>
          </div>
          <div className="min-w-[180px]">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Algorithms learned</span>
              <span className="metric font-semibold">
                {totalLearned}
                <span className="text-slate-400 dark:text-slate-500">/{totalCases}</span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full rounded-full bg-indigo-500 transition-[width]" style={{ width: `${overallPct}%` }} />
            </div>
          </div>
        </header>

        <Link
          to="/learn/beginner"
          className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-600/20 transition-transform hover:scale-[1.005] sm:p-6"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-white/10 blur-2xl"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="text-2xs font-semibold tracking-[0.14em] text-white/70 uppercase">Start here</div>
              <h2 className="mt-1 text-xl font-semibold">Beginner Method (Layer by Layer)</h2>
              <p className="mt-1.5 max-w-xl text-sm text-white/80">
                Seven steps from your first solve to a consistent finish, with algorithms and a 3D cube for every step.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {BEGINNER_STEPS.map((s) => (
                  <span
                    key={s.id}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-xs font-semibold"
                    title={s.title}
                  >
                    {s.step}
                  </span>
                ))}
                <span className="ml-1 text-xs text-white/60">7 steps</span>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-indigo-700 sm:self-auto">
              Open guide <span aria-hidden>→</span>
            </span>
          </div>
        </Link>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold tracking-tight">CFOP library</h2>
            <Link to="/trainer" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
              Trainer →
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {ALG_SETS.map((set) => {
              const total = CASES[set.id].length
              const learned = learnedOf(set.id)
              const pct = total ? Math.round((learned / total) * 100) : 0
              const style = SET_STYLE[set.id]
              return (
                <Link
                  key={set.id}
                  to={`/learn/${set.id}`}
                  className={`card flex flex-col gap-2 transition-all hover:-translate-y-0.5 hover:shadow-md ${style.hover}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-bold tracking-wide ${style.soft} ${style.text}`}>
                      {set.shortName}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">{total} cases</span>
                  </div>
                  <p className="line-clamp-2 min-h-[2.5rem] text-sm text-slate-500 dark:text-slate-400">
                    {set.description}
                  </p>
                  <div className="mt-auto space-y-1 pt-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-2xs text-slate-500 dark:text-slate-400">
                      <span>
                        {learned}/{total} learned
                      </span>
                      <span className="metric">{pct}%</span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            to="/learn/notation"
            className="card group flex items-start gap-3 transition-colors hover:border-indigo-400 dark:hover:border-indigo-500/60"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <span className="font-mono text-sm font-bold">R</span>
            </div>
            <div>
              <h2 className="font-semibold">Notation &amp; grip</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Understand U, D, L, R, F, B, primes, doubles, wide/slice moves and whole-cube rotations. Try each move on a
                live cube.
              </p>
            </div>
          </Link>
          <Link
            to="/trainer"
            className="card group flex items-start gap-3 transition-colors hover:border-indigo-400 dark:hover:border-indigo-500/60"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <span aria-hidden>◎</span>
            </div>
            <div>
              <h2 className="font-semibold">Recognition trainer</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Get random cases, recognise them and apply the algorithm against the clock. See which cases are still slow.
              </p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}
