import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import { PlayIcon, RewindIcon } from '../../../components/layout/icons'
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
    // Wait for the player to pick up the new alg, then play
    requestAnimationFrame(() => ref.current?.play())
  }

  return (
    <div className="mx-auto max-w-6xl p-4">
      <LearnNav />

      <header className="mt-5 space-y-2">
        <div className="eyebrow">Beginner method</div>
        <h1 className="text-2xl font-bold tracking-tight">Layer by Layer — 7 steps</h1>
        <p className="max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Hold the cube with white on the bottom and yellow on top. Work through the steps in order — each one builds on
          the previous.
        </p>
        <nav className="flex flex-wrap gap-1.5 pt-1 lg:hidden">
          {BEGINNER_STEPS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="chip bg-slate-200 text-slate-700 hover:bg-indigo-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-indigo-950"
            >
              {s.step}. {shortTitle(s.title)}
            </a>
          ))}
        </nav>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className="card space-y-3 lg:sticky lg:top-4">
          <div className="aspect-square w-full overflow-hidden rounded-lg bg-slate-50 dark:bg-slate-950">
            <TwistyCube ref={ref} alg={alg.text} tempoScale={tempo} background="none" />
          </div>
          <div className="flex items-center gap-1.5">
            <button className="btn-primary" onClick={() => ref.current?.play()}>
              <PlayIcon className="h-3.5 w-3.5" />
              Play
            </button>
            <button className="btn-ghost" onClick={() => ref.current?.jumpToStart()}>
              <RewindIcon className="h-3.5 w-3.5" />
              Reset
            </button>
            <select
              className="select ml-auto"
              value={tempo}
              onChange={(e) => setTempo(Number(e.target.value))}
              title="Animation speed"
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2×</option>
            </select>
          </div>
          <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
            <div className="text-2xs text-slate-500 dark:text-slate-400">{alg.label}</div>
            <AlgText alg={alg.text || '—'} className="text-sm" />
          </div>

          <div className="hidden border-t border-slate-200 pt-2 lg:block dark:border-slate-800">
            <div className="eyebrow px-2 py-1">Steps</div>
            <div className="space-y-0.5">
              {BEGINNER_STEPS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="flex items-center gap-2 rounded-md px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-2xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {s.step}
                  </span>
                  <span className="truncate">{shortTitle(s.title)}</span>
                </a>
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-4">
          {BEGINNER_STEPS.map((step) => (
            <section key={step.id} id={step.id} className="card scroll-mt-4 space-y-3">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                  {step.step}
                </span>
                <div>
                  <h2 className="font-semibold">{step.title}</h2>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Goal: {step.goal}</p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{step.description}</p>

              <ul className="list-inside list-disc space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {step.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>

              {step.algs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="eyebrow">Algorithms</div>
                  {step.algs.map((a) => (
                    <div
                      key={a.name + a.alg}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2 transition-colors hover:border-indigo-300 dark:border-slate-700 dark:hover:border-indigo-500/50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{a.name}</div>
                        <AlgText alg={a.alg} className="text-sm text-indigo-600 dark:text-indigo-400" />
                        <div className="text-xs text-slate-500 dark:text-slate-400">{a.when}</div>
                      </div>
                      <button className="btn-ghost shrink-0" onClick={() => run(a.alg, a.name)}>
                        <PlayIcon className="h-3.5 w-3.5" />
                        3D
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {step.tips && (
                <ul className="space-y-1 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  {step.tips.map((t) => (
                    <li key={t}>
                      <span aria-hidden className="mr-1">
                        💡
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>

      <div className="card mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Got your first solve? Move on to CFOP to bring your times under a minute.
        </p>
        <div className="flex gap-2">
          <Link to="/learn/f2l" className="btn-primary">
            Learn F2L
          </Link>
          <Link to="/learn/oll" className="btn-ghost">
            Browse OLL
          </Link>
        </div>
      </div>
    </div>
  )
}
