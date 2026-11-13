import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ForwardIcon,
  PauseIcon,
  PlayIcon,
  RewindIcon,
} from '../../../components/layout/icons'
import {
  casesOfSet,
  getCase,
  getGroupName,
  isAlgSetId,
  neighbourCases,
  stickeringOfSet,
} from '../../../data/algs'
import { db, uid } from '../../../db/db'
import type { LearnStatus } from '../../../lib/types'
import { AlgText, STATUS_DOT, STATUS_LABEL, saveAlgProgress, useAlgProgressMap } from '../shared'

const STATUSES: LearnStatus[] = ['unknown', 'learning', 'learned']

export default function AlgCasePage() {
  const { set, caseId } = useParams()
  const progressMap = useAlgProgressMap()
  const ref = useRef<TwistyCubeHandle>(null)

  const [selected, setSelected] = useState<number | null>(null)
  const [customInput, setCustomInput] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<'case' | 'solved'>('case')
  const [tempo, setTempo] = useState(1)
  const [backView, setBackView] = useState<'none' | 'side-by-side'>('none')

  const algCase = caseId ? getCase(caseId) : undefined
  const progress = algCase ? progressMap.get(algCase.id) : undefined

  // Sync the selected algorithm from saved progress
  useEffect(() => {
    if (!progress) return
    setSelected((cur) => cur ?? progress.chosenAlg)
    setCustomInput((cur) => cur ?? progress.customAlg ?? '')
  }, [progress])

  if (!algCase || !set || !isAlgSetId(set) || algCase.set !== set) {
    return <Navigate to={set && isAlgSetId(set) ? `/learn/${set}` : '/learn'} replace />
  }

  const chosenIndex = Math.min(selected ?? 0, algCase.algs.length - 1)
  const customAlg = (customInput ?? '').trim()
  const effectiveAlg = customAlg || algCase.algs[chosenIndex]
  const status = progress?.status ?? 'unknown'
  const { prev, next } = neighbourCases(algCase.id)
  const groupCases = casesOfSet(algCase.set).filter((c) => c.group === algCase.group)

  const chooseAlg = (index: number) => {
    setSelected(index)
    setCustomInput('')
    void saveAlgProgress(algCase.id, { chosenAlg: index, customAlg: undefined })
  }

  const applyCustom = () => {
    void saveAlgProgress(algCase.id, { customAlg: customAlg || undefined })
  }

  const mark = async (s: LearnStatus) => {
    await saveAlgProgress(algCase.id, { status: s })
    if (s !== 'unknown') await db.trainerResults.add({ id: uid(), caseId: algCase.id, time: 0, createdAt: Date.now(), mode: 'timed' })
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <header className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <nav className="flex min-w-0 items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
            <Link to="/learn" className="shrink-0 hover:text-indigo-600 dark:hover:text-indigo-400">
              Academy
            </Link>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <Link to={`/learn/${set}`} className="shrink-0 font-medium text-indigo-600 dark:text-indigo-400">
              {set.toUpperCase()}
            </Link>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate">{getGroupName(algCase.set, algCase.group)}</span>
          </nav>
          <div className="flex shrink-0 gap-1">
            {prev && (
              <Link to={`/learn/${set}/${prev.id}`} className="btn-ghost" title={prev.name}>
                <ChevronLeftIcon className="h-4 w-4" />
                <span className="hidden max-w-28 truncate sm:inline">{prev.name}</span>
              </Link>
            )}
            {next && (
              <Link to={`/learn/${set}/${next.id}`} className="btn-ghost" title={next.name}>
                <span className="hidden max-w-28 truncate sm:inline">{next.name}</span>
                <ChevronRightIcon className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">{algCase.name}</h1>
          <span className="chip-muted">{getGroupName(algCase.set, algCase.group)}</span>
          <span
            className={`chip text-white ${
              status === 'learned' ? 'bg-emerald-600' : status === 'learning' ? 'bg-amber-600' : 'bg-slate-500'
            }`}
          >
            {STATUS_LABEL[status]}
          </span>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
        <div className="card space-y-3 lg:sticky lg:top-4">
          <div className="aspect-square w-full overflow-hidden rounded-lg bg-slate-50 dark:bg-slate-950">
            <TwistyCube
              ref={ref}
              alg={effectiveAlg}
              setupAlg={algCase.setup ?? ''}
              setupAnchor={anchor === 'case' ? 'end' : 'start'}
              stickering={algCase.stickering ?? stickeringOfSet(algCase.set)}
              tempoScale={tempo}
              backView={backView}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button className="btn-primary" onClick={() => ref.current?.play()}>
              <PlayIcon className="h-3.5 w-3.5" />
              Play
            </button>
            <button className="btn-subtle" onClick={() => ref.current?.pause()}>
              <PauseIcon className="h-3.5 w-3.5" />
              Pause
            </button>
            <button className="btn-ghost" onClick={() => ref.current?.jumpToStart()} title="Jump to start">
              <RewindIcon className="h-3.5 w-3.5" />
            </button>
            <button className="btn-ghost" onClick={() => ref.current?.jumpToEnd()} title="Jump to end">
              <ForwardIcon className="h-3.5 w-3.5" />
            </button>
            <select
              className="select ml-auto"
              value={tempo}
              onChange={(e) => setTempo(Number(e.target.value))}
              title="Playback speed"
            >
              <option value={0.3}>0.3×</option>
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2×</option>
            </select>
            <button
              className="btn-ghost"
              onClick={() => setBackView(backView === 'none' ? 'side-by-side' : 'none')}
              title="Toggle back view"
            >
              {backView === 'none' ? 'Back view' : 'Hide back'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Show</span>
            <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  anchor === 'case'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
                onClick={() => setAnchor('case')}
              >
                Case state
              </button>
              <button
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  anchor === 'solved'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
                onClick={() => setAnchor('solved')}
              >
                From solved
              </button>
            </div>
            {algCase.setup && (
              <span className="ml-auto flex items-center gap-1">
                Setup: <AlgText alg={algCase.setup} className="text-2xs" />
              </span>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="card space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Algorithms</h2>
              <span className="text-2xs text-slate-400 dark:text-slate-500">Tap to use</span>
            </div>
            <div className="space-y-1.5">
              {algCase.algs.map((a, i) => (
                <button
                  key={a + i}
                  onClick={() => chooseAlg(i)}
                  className={`flex w-full items-start gap-2 rounded-lg border p-2 text-left transition-colors ${
                    !customAlg && i === chosenIndex
                      ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/10'
                      : 'border-slate-200 hover:border-indigo-400 dark:border-slate-700 dark:hover:border-indigo-500/60'
                  }`}
                >
                  <span className="mt-0.5 w-5 shrink-0 text-xs text-slate-400">#{i + 1}</span>
                  <AlgText alg={a} className="text-sm" />
                </button>
              ))}
            </div>
          </div>

          <div className="card space-y-2">
            <h2 className="font-semibold">Your algorithm</h2>
            <input
              className="input w-full font-mono"
              placeholder="e.g. R U R' U'"
              value={customInput ?? ''}
              onChange={(e) => setCustomInput(e.target.value)}
              onBlur={applyCustom}
            />
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={applyCustom}>
                Save
              </button>
              <button className="btn-ghost" onClick={() => chooseAlg(chosenIndex)}>
                Reset to default
              </button>
            </div>
          </div>

          <div className="card space-y-2">
            <h2 className="font-semibold">Progress</h2>
            <div className="flex flex-wrap gap-1.5">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => void mark(s)}
                  className={`btn ${status === s ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
                >
                  <span className={`h-2 w-2 rounded-full ${STATUS_DOT[s]}`} />
                  {STATUS_LABEL[s]}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link to={`/trainer?case=${algCase.id}`} className="btn-primary">
                Practice this case
              </Link>
              {next && (
                <Link to={`/learn/${set}/${next.id}`} className="btn-ghost">
                  Next case
                  <ChevronRightIcon className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          {groupCases.length > 1 && (
            <div className="card space-y-2">
              <h2 className="text-sm font-semibold">{getGroupName(algCase.set, algCase.group)}</h2>
              <div className="grid grid-cols-2 gap-1">
                {groupCases.map((c) => {
                  const isCurrent = c.id === algCase.id
                  const p = progressMap.get(c.id)
                  return (
                    <Link
                      key={c.id}
                      to={`/learn/${set}/${c.id}`}
                      className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors ${
                        isCurrent
                          ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[p?.status ?? 'unknown']}`} />
                      <span className="truncate">{c.name}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
