import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { confirmDialog } from '../../components/dialogs'
import { useModalCount } from '../../components/Modal'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { casesOfSet, getCase, getGroupName, groupsOfSet, stickeringOfSet, type AlgCase } from '../../data/algs'
import { db, uid } from '../../db/db'
import { formatTime } from '../../lib/format'
import type { AlgProgress, AlgSetId } from '../../lib/types'
import { useSettings } from '../../store/settings'
import { FormulaDiagram } from '../learn/FormulaDiagram'
import { AlgText, useAlgProgressMap } from '../learn/shared'
import { TimerDisplay } from '../timer/TimerDisplay'
import { useTimer } from '../timer/useTimer'
import { pickWeighted, statsByCase, type CaseStat } from './trainerLogic'

const SET_IDS: AlgSetId[] = ['f2l', 'oll', 'pll']
type Attempt = Parameters<typeof db.trainerResults.add>[0]

function chosenAlg(entry: AlgCase, progress: Map<string, AlgProgress>) {
  const saved = progress.get(entry.id)
  return saved?.customAlg || entry.algs[Math.min(saved?.chosenAlg ?? 0, entry.algs.length - 1)]
}

function CaseDiagram({ entry }: { entry: AlgCase }) {
  return <FormulaDiagram label={`${entry.name} case diagram`} setup={entry.setup} alg={entry.setup ? undefined : entry.algs[0]}
    stickering={entry.stickering ?? (entry.set === 'f2l' ? 'LS' : stickeringOfSet(entry.set))} lastLayer={entry.set !== 'f2l'} />
}

export default function TrainerPage() {
  const [params, setParams] = useSearchParams()
  const focusCase = getCase(params.get('case') ?? '')
  const [setId, setSetId] = useState<AlgSetId>(focusCase?.set ?? 'oll')
  const [group, setGroup] = useState('all')
  const [onlyUnlearned, setOnlyUnlearned] = useState(false)
  const [session, setSession] = useState<AlgCase[] | null>(null)
  const progress = useAlgProgressMap()
  const results = useLiveQuery(() => db.trainerResults.orderBy('createdAt').reverse().limit(5000).toArray(), [])
  const stats = useMemo(() => statsByCase((results ?? []).filter((result) => result.mode === 'timed')), [results])
  const setCases = casesOfSet(setId)
  const pool = setCases.filter((entry) => (group === 'all' || entry.group === group) && (!onlyUnlearned || progress.get(entry.id)?.status !== 'learned'))
  const learned = setCases.filter((entry) => progress.get(entry.id)?.status === 'learned').length

  if (focusCase || session) {
    return <TrainingSession key={focusCase?.id ?? 'filtered'} cases={focusCase ? [focusCase] : session!} progress={progress} stats={stats}
      onClose={() => {
        setSession(null)
        if (focusCase) {
          setSetId(focusCase.set)
          setGroup('all')
          setParams((previous) => {
            const next = new URLSearchParams(previous)
            next.delete('case')
            return next
          }, { replace: true })
        }
      }} />
  }

  return (
    <div className="trainer-page flex h-full min-h-0 flex-col">
      <header className="timer-page-header trainer-header" aria-label="Training filters and actions">
        <div className="timer-brand-slot" aria-hidden="true" />
        <div className="trainer-header-filters flex min-w-0 items-center gap-2">
          <NavbarDropdown label="Algorithm set" value={setId} onChange={(id) => { setSetId(id as AlgSetId); setGroup('all') }}
            options={SET_IDS.map((id) => ({ value: id, label: id.toUpperCase() }))} />
          <NavbarDropdown label="Case group" value={group} onChange={setGroup}
            options={[{ value: 'all', label: 'All groups' }, ...groupsOfSet(setId).map((option) => ({ value: option.id, label: option.name }))]} />
          <NavbarDropdown label="Learning status" value={onlyUnlearned ? 'unlearned' : 'all'} onChange={(value) => setOnlyUnlearned(value === 'unlearned')}
            options={[{ value: 'all', label: 'All statuses' }, { value: 'unlearned', label: 'Unlearned' }]} />
        </div>
        <div className="trainer-header-actions flex items-center gap-2">
          <span className="whitespace-nowrap text-xs text-[var(--timer-muted)]">{learned}/{setCases.length} learned</span>
          <button type="button" className="btn-primary disabled:opacity-50" disabled={!pool.length} onClick={() => setSession(pool)}>Train</button>
        </div>
      </header>
      <div className="page-scroll trainer-catalog-scroll flex-1">
        {pool.length ? (
          <ul className="trainer-cases m-0 grid list-none gap-2 p-0" aria-label="Training cases">
            {pool.map((entry) => (
              <li key={entry.id}>
                <button type="button" aria-label={`Train ${entry.name}`} onClick={() => setSession([entry])}
                  className="trainer-case flex h-full w-full items-center gap-3 rounded-lg border border-[var(--timer-border)] bg-[var(--timer-surface)] p-3 text-left transition-colors hover:border-[var(--timer-muted)] focus-visible:border-[var(--timer-accent)]">
                  <div className="trainer-diagram w-16 shrink-0 sm:w-[84px]" aria-hidden="true"><CaseDiagram entry={entry} /></div>
                  <span className="min-w-0">
                    <span className="block font-semibold">{entry.name}</span>
                    <AlgText className="mt-1 block text-xs leading-relaxed wrap-break-word text-[var(--timer-muted)]" alg={chosenAlg(entry, progress)} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-12 text-center text-sm text-[var(--timer-muted)]">
            <p>No cases match the current filters.</p>
            <button type="button" className="btn-ghost mt-2" onClick={() => { setGroup('all'); setOnlyUnlearned(false) }}>Clear filters</button>
          </div>
        )}
        {!!results?.length && (
          <button type="button" className="btn-danger mt-3" onClick={async () => {
            if (await confirmDialog('Delete all trainer history? This cannot be undone.', 'Clear trainer history')) await db.trainerResults.clear()
          }}>Clear trainer history</button>
        )}
      </div>
    </div>
  )
}

function TrainingSession({ cases, stats, progress, onClose }: {
  cases: AlgCase[]; stats: Map<string, CaseStat>; progress: Map<string, AlgProgress>; onClose: () => void
}) {
  const settings = useSettings(useShallow((s) => ({ holdTime: s.holdTime, precision: s.precision, runningDisplay: s.runningDisplay,
    timerSize: s.timerSize, stopKey: s.stopKey, escapeAction: s.escapeAction, zeroOutAfterSolve: s.zeroOutAfterSolve })))
  const modalOpen = useModalCount((s) => s.count > 0)
  const [current, setCurrent] = useState(() => pickWeighted(cases, stats) ?? cases[0])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [showAlg, setShowAlg] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [betweenCases, setBetweenCases] = useState(false)
  const [panel, setPanel] = useState('History')
  const pending = useRef<Attempt | null>(null)
  const savingRef = useRef(false)
  const nextTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(nextTimer.current), [])

  function advance() {
    window.clearTimeout(nextTimer.current)
    setBetweenCases(false)
    setShowAlg(false)
    setCurrent(pickWeighted(cases, stats, current.id) ?? current)
  }

  async function saveResult() {
    const result = pending.current
    if (!result || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setSaveError(false)
    try {
      await db.trainerResults.add(result)
      pending.current = null
      setAttempts((previous) => [...previous, result])
      if (cases.length > 1) {
        setBetweenCases(true)
        nextTimer.current = window.setTimeout(advance, 250)
      }
    } catch {
      setSaveError(true)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const timer = useTimer({
    inspection: false, holdTime: settings.holdTime, stopKey: settings.stopKey, escapeAction: settings.escapeAction,
    enabled: !modalOpen && !saving && !saveError && !betweenCases,
    onFinish: (time) => {
      if (pending.current || savingRef.current || betweenCases || time <= 0) return
      pending.current = { id: uid(), caseId: current.id, time, createdAt: Date.now(), mode: 'timed' }
      void saveResult()
    },
  })
  const active = timer.phase !== 'idle' && timer.phase !== 'stopped'
  const locked = active || saving || saveError
  const last = attempts.at(-1)
  const [total, best] = attempts.reduce(([sum, min], attempt) => [sum + attempt.time, Math.min(min, attempt.time)], [0, Infinity])
  const timeText = (time: number) => formatTime(time, settings.precision)
  const panels = ['History', 'Stats', 'Algorithm']

  return (
    <div className="trainer-page trainer-session flex h-full min-h-0 flex-col">
      <header className="timer-page-header trainer-header" aria-label="Training session actions" inert={active}
        onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
        <div className="timer-brand-slot" aria-hidden="true" />
        <div className="trainer-header-set text-sm text-[var(--timer-muted)]">{current.set.toUpperCase()}</div>
        <div className="trainer-header-actions flex items-center gap-2">
          <button type="button" className="btn-ghost" disabled={locked || cases.length < 2} onClick={advance}>Next case</button>
          <button type="button" className="btn-subtle" disabled={locked} onClick={onClose}>Close</button>
        </div>
      </header>
      {saving && <p className="px-4 py-1 text-sm" role="status">Saving attempt…</p>}
      {saveError && <div className="flex flex-wrap items-center gap-2 px-4 py-1 text-sm" role="alert"><p>Could not save this attempt. Retry before continuing.</p><button type="button" className="btn-subtle" onClick={() => void saveResult()}>Retry save</button></div>}
      <div className={`cube-desk${active ? ' cube-desk-active' : ''}`}>
        <div className="cube-desk-stage">
          <section className="cube-desk-scramble" aria-label="Current case" inert={active}>
            <div className="flex items-center justify-center gap-3">
              <div className="trainer-diagram trainer-prompt shrink-0"><CaseDiagram entry={current} /></div>
              <div className="min-w-0">
                <h2 className="font-semibold">{current.name}</h2>
                <p className="text-xs">{getGroupName(current.set, current.group)}</p>
                {current.setup && <AlgText className="mt-1 block text-xs leading-relaxed wrap-break-word" alg={current.setup} />}
              </div>
            </div>
          </section>
          <section className="cube-desk-clock" aria-label="Timer">
            <div className="flex min-h-0 flex-1 flex-col [container-type:inline-size]">
              <div className="no-select flex flex-1 touch-none cursor-pointer flex-col items-center justify-center"
                onTouchStart={() => { if (!modalOpen) timer.press() }}
                onTouchEnd={() => { if (!modalOpen) timer.release() }}
                onTouchCancel={timer.cancel}>
                <TimerDisplay containerSized phase={timer.phase} elapsed={timer.elapsed} clock={timer.clock}
                  inspectionLeft={0} inspectionState="none" inInspection={false} precision={settings.precision} runningDisplay={settings.runningDisplay}
                  timerSize={settings.timerSize} zeroOutAfterSolve={settings.zeroOutAfterSolve} lastResult={last ? { time: last.time, penalty: 'none' } : null} />
              </div>
            </div>
            {!active && <p className="shrink-0 text-center text-[11px] text-[var(--timer-muted)]">Self-reported physical cube time. Moves and solve correctness are not verified.</p>}
          </section>
        </div>
        <div className="cube-desk-panels trainer-panels" inert={active}>
          <div className="trainer-panel-switch" role="group" aria-label="Training panels">
            {panels.map((name) => <button type="button" key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>{name}</button>)}
          </div>
          <section aria-label="History" data-selected={panel === 'History'}>
            <h2 className="eyebrow mb-2">History</h2>
            {attempts.length ? <ol className="m-0 list-none p-0">{attempts.slice(-200).reverse().map((attempt, index) => (
              <li key={attempt.id} className="flex items-center gap-2 border-b border-[var(--timer-border)] py-1.5">
                <span className="text-[var(--timer-muted)]">{attempts.length - index}</span><span>{getCase(attempt.caseId)?.name}</span><span className="ml-auto font-mono">{timeText(attempt.time)}</span>
              </li>
            ))}</ol> : <p className="text-[var(--timer-muted)]">No attempts this session.</p>}
          </section>
          <section aria-label="Stats" data-selected={panel === 'Stats'}>
            <h2 className="eyebrow mb-2">Stats</h2>
            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded border border-[var(--timer-border)] bg-[var(--timer-border)]">
              {Object.entries({ Attempts: attempts.length, Best: last ? timeText(best) : '—', Avg: last ? timeText(total / attempts.length) : '—' }).map(([label, value]) => (
                <div className="cube-stat-cell" key={label}><dt className="cube-stat-label">{label}</dt><dd className="cube-stat-value">{value}</dd></div>
              ))}
            </dl>
            <details className="mt-2">
              <summary className="cursor-pointer text-[var(--timer-muted)]">All-time by case</summary>
              <table className="mt-1 w-full tabular-nums">
                <thead><tr className="text-left text-[var(--timer-muted)]"><th scope="col">Case</th><th scope="col">Attempts</th><th scope="col">Best</th><th scope="col">Avg</th></tr></thead>
                <tbody>{casesOfSet(current.set).map((entry) => {
                  const stat = stats.get(entry.id)
                  return stat?.timed ? <tr key={entry.id}><td>{entry.name}</td><td>{stat.timed}</td><td>{timeText(stat.best)}</td><td>{timeText(stat.mean)}</td></tr> : null
                })}</tbody>
              </table>
            </details>
          </section>
          <section aria-label="Algorithm" data-selected={panel === 'Algorithm'}>
            <h2 className="eyebrow mb-2">Algorithm</h2>
            <div className="flex flex-wrap gap-1">
              <button type="button" className="btn-ghost" aria-expanded={showAlg} onClick={() => setShowAlg(!showAlg)}>{showAlg ? 'Hide algorithm' : 'Show algorithm'}</button>
              {!locked && <Link className="btn-ghost" to={`/learn/${current.set}/${current.id}`}>Details</Link>}
            </div>
            {showAlg && <AlgText className="mt-2 block leading-relaxed wrap-break-word" alg={chosenAlg(current, progress)} />}
          </section>
        </div>
      </div>
    </div>
  )
}
