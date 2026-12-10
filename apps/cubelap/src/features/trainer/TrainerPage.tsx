import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Alg } from 'cubing/alg'
import { cube3x3x3 } from 'cubing/puzzles'
import { ChevronDown, LayoutGrid, List, Plus, Star } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { Modal, useModalCount } from '@rubik/shared/components/Modal'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'
import { Input } from '@rubik/shared/components/ui/input'
import { casesOfSet, getCase, getGroupName, groupsOfSet, stickeringOfSet } from '@rubik/shared/data/algs/legacy'
import type { AlgCase } from '@rubik/shared/data/algs/types'
import { db, readTrainerCatalog, uid, updateTrainerCatalog } from '../../db/db'
import { formatTime } from '@rubik/shared/lib/format'
import type { AlgProgress, AlgSetId, LearnStatus } from '@rubik/shared/lib/types'
import { useSettings } from '../../store/settings'
import { FormulaDiagram } from '@rubik/shared/formula/FormulaDiagram'
import { AlgText } from '@rubik/shared/formula/AlgText'
import { cubeLoreUrl } from '../../cubeLoreUrl'
import { saveAlgProgress, useAlgProgressMap } from './algProgress'
import { TimerDisplay } from '../timer/TimerDisplay'
import { useTimer } from '../timer/useTimer'
import { pickWeighted, statsByCase, type CaseStat } from './trainerLogic'
import { CUSTOM_GROUP, EMPTY_TRAINER_CATALOG, type TrainerCatalog } from './catalog'

const SET_IDS = ['f2l', 'oll', 'pll'] as const
const isTrainerSet = (set: AlgSetId): set is typeof SET_IDS[number] => SET_IDS.some((id) => id === set)
const STATUS_OPTIONS = [
  { value: 'unknown', label: 'Not started' },
  { value: 'learning', label: 'Learning' },
  { value: 'learned', label: 'Learned' },
]
type Attempt = Parameters<typeof db.trainerResults.add>[0]

function chosenAlg(entry: AlgCase, progress: Map<string, AlgProgress>) {
  const saved = progress.get(entry.id)
  return saved?.customAlg || entry.algs[Math.min(saved?.chosenAlg ?? 0, entry.algs.length - 1)]
}

function CaseDiagram({ entry }: { entry: AlgCase }) {
  return <FormulaDiagram label={`${entry.name} case diagram`} setup={entry.setup} alg={entry.setup ? undefined : entry.algs[0]}
    stickering={entry.stickering ?? (entry.set === 'f2l' ? 'LS' : stickeringOfSet(entry.set))} lastLayer={entry.group !== CUSTOM_GROUP && entry.set !== 'f2l'} />
}

export default function TrainerPage() {
  const [params, setParams] = useSearchParams()
  const linkedCase = getCase(params.get('case') ?? '')
  const focusCase = linkedCase?.puzzle === '3x3' && isTrainerSet(linkedCase.set) ? linkedCase : undefined
  const [setId, setSetId] = useState<AlgSetId | 'custom'>(focusCase?.set ?? 'oll')
  const [group, setGroup] = useState('all')
  const [status, setStatus] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const catalog = useLiveQuery(async () => {
    try {
      return await readTrainerCatalog()
    } catch {
      return null
    }
  }, [])
  const { view: layout, favorites: favoriteIds, custom: storedCustom } = catalog ?? EMPTY_TRAINER_CATALOG
  const custom = useMemo(() => storedCustom.map((entry): AlgCase => ({ ...entry, puzzle: '3x3' })), [storedCustom])
  const [editing, setEditing] = useState<AlgCase | 'new' | null>(null)
  const [session, setSession] = useState<AlgCase[] | null>(null)
  const progress = useAlgProgressMap()
  const results = useLiveQuery(() => db.trainerResults.orderBy('createdAt').reverse().limit(5000).toArray(), [])
  const stats = useMemo(() => statsByCase((results ?? []).filter((result) => result.mode === 'timed')), [results])
  const setCases = setId === 'custom' ? custom : casesOfSet(setId)
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds])
  const pool = setCases.filter((entry) => (group === 'all' || entry.group === group)
    && (status === 'all' || status === (progress.get(entry.id)?.status ?? 'unknown'))
    && (!favoritesOnly || favorites.has(entry.id)))
  const learned = setCases.filter((entry) => progress.get(entry.id)?.status === 'learned').length
  const learning = setCases.filter((entry) => progress.get(entry.id)?.status === 'learning').length
  const trainOptions = [
    { label: 'Train All', cases: pool },
    { label: 'Train Favorites', cases: pool.filter((entry) => favorites.has(entry.id)) },
    { label: 'Train Learning', cases: pool.filter((entry) => progress.get(entry.id)?.status === 'learning') },
  ]

  async function updateCatalog(update: (current: TrainerCatalog) => TrainerCatalog) {
    try {
      await updateTrainerCatalog(update)
      setCatalogError('')
      return true
    } catch {
      setCatalogError('Could not save trainer catalog changes on this device.')
      return false
    }
  }

  function clearFilters() {
    setGroup('all')
    setStatus('all')
    setFavoritesOnly(false)
  }

  if (focusCase || session) {
    return <TrainingSession key={focusCase?.id ?? 'filtered'} cases={focusCase ? [focusCase] : session!}
      customCases={custom} progress={progress} stats={stats}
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
      <header className="timer-page-header trainer-header trainer-catalog-header" aria-label="Training filters and actions">
        <div className="trainer-title-row">
          <div className="timer-brand-slot" aria-hidden="true" />
          <h1 className="sr-only">Trainer</h1>
          <button type="button" className="btn-primary ml-auto" onClick={() => setEditing('new')}>Create New <Plus size={16} aria-hidden="true" /></button>
        </div>
        <div className="trainer-toolbar">
          <div className="trainer-header-filters flex min-w-0 flex-wrap items-center gap-2">
            <span className="trainer-event" aria-label="Trainer event type: 3×3">3×3</span>
            <NavbarDropdown label="Algorithm set" value={setId} onChange={(id) => { setSetId(id as AlgSetId | 'custom'); setGroup('all') }}
              options={[{ value: 'custom', label: 'Custom' }, ...SET_IDS.map((id) => ({ value: id, label: id.toUpperCase() }))]} />
            {setId !== 'custom' && <NavbarDropdown label="Case group" value={group} onChange={setGroup} maxWidth={154}
              options={[{ value: 'all', label: 'All groups' }, ...groupsOfSet(setId).map((option) => ({ value: option.id, label: option.name }))]} />}
            <NavbarDropdown label="Learning status" value={status} onChange={setStatus}
              options={[{ value: 'all', label: 'All cases' }, ...STATUS_OPTIONS]} />
            <button type="button" className="btn-subtle trainer-icon" title="Show favorites only" aria-label="Show favorites only" aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly(!favoritesOnly)}><Star size={16} fill={favoritesOnly ? 'currentColor' : 'none'} aria-hidden="true" /></button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="btn-primary">Train <ChevronDown size={15} aria-hidden="true" /></button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-40">
                {trainOptions.map((option) => <DropdownMenuItem key={option.label} disabled={!option.cases.length}
                  className="focus:bg-muted" onSelect={() => setSession(option.cases)}>{option.label}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="trainer-header-actions flex items-center gap-2">
            <div className="trainer-progress" aria-label={`${learned} learned, ${learning} learning, ${setCases.length - learned - learning} not started`} role="img">
              <span className="whitespace-nowrap">{learned}/{setCases.length} learned</span>
              <span className="trainer-progress-track" aria-hidden="true">
                <span style={{ flexGrow: learned }} /><span style={{ flexGrow: learning }} /><span style={{ flexGrow: setCases.length - learned - learning }} />
              </span>
            </div>
            <div className="trainer-view-switch" role="group" aria-label="Trainer layout">
              {(['grid', 'list'] as const).map((view) => {
                const Icon = view === 'grid' ? LayoutGrid : List
                const label = view === 'grid' ? 'Grid view' : 'List view'
                return <button type="button" key={view} className="btn-ghost trainer-icon" title={label} aria-label={label} aria-pressed={layout === view}
                  onClick={() => void updateCatalog((current) => ({ ...current, view }))}><Icon size={16} aria-hidden="true" /></button>
              })}
            </div>
          </div>
        </div>
      </header>
      <div className="page-scroll trainer-catalog-scroll flex-1">
        {(catalogError || catalog === null) && <p className="mb-2 text-sm text-[var(--app-danger)]" role="alert">{catalogError || 'Could not load the Trainer catalog.'}</p>}
        {pool.length ? (
          <ul className="trainer-cases m-0 grid list-none gap-2 p-0" data-view={layout} aria-label="Training cases">
            {pool.map((entry) => (
              <li key={entry.id} className="trainer-case rounded-lg border border-[var(--timer-border)] bg-[var(--timer-surface)]">
                <button type="button" aria-label={`Train ${entry.name}`} onClick={() => setSession([entry])}
                  className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-[var(--app-surface-raised)]">
                  <div className="trainer-diagram w-16 shrink-0 sm:w-[84px]" aria-hidden="true"><CaseDiagram entry={entry} /></div>
                  <span className="min-w-0">
                    <span className="block font-semibold wrap-break-word">{entry.name}</span>
                    <AlgText className="mt-1 block text-xs leading-relaxed wrap-break-word text-[var(--timer-muted)]" alg={chosenAlg(entry, progress)} />
                  </span>
                </button>
                <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
                  <NavbarDropdown label={`Learning status for ${entry.name}`} value={progress.get(entry.id)?.status ?? 'unknown'} options={STATUS_OPTIONS}
                    onChange={(value) => {
                      setCatalogError('')
                      void saveAlgProgress(entry.id, { status: value as LearnStatus }).catch(() => setCatalogError('Could not save learning status.'))
                    }} />
                  <button type="button" className="btn-ghost trainer-icon" aria-label={`Favorite ${entry.name}`} title="Favorite" aria-pressed={favorites.has(entry.id)}
                    disabled={!catalog} onClick={() => void updateCatalog((current) => ({
                      ...current, favorites: current.favorites.includes(entry.id) ? current.favorites.filter((id) => id !== entry.id) : [...current.favorites, entry.id],
                    }))}>
                    <Star size={16} fill={favorites.has(entry.id) ? 'currentColor' : 'none'} aria-hidden="true" />
                  </button>
                  {entry.group === CUSTOM_GROUP && <button type="button" className="btn-ghost" onClick={() => setEditing(entry)}>Edit</button>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-12 text-center text-sm text-[var(--timer-muted)]">
            <p>{setCases.length ? 'No cases match the current filters.' : 'No custom cases yet.'}</p>
            {setCases.length > 0 && <button type="button" className="btn-ghost mt-2" onClick={clearFilters}>Clear filters</button>}
          </div>
        )}
      </div>
      {editing && <CustomTrainerForm entry={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSave={async (entry) => {
        if (!await updateCatalog((current) => ({
          ...current, custom: editing === 'new' ? [...current.custom, entry] : current.custom.map((item) => item.id === entry.id ? entry : item),
        }))) return false
        setSetId('custom')
        clearFilters()
        setEditing(null)
        return true
      }} />}
    </div>
  )
}

function CustomTrainerForm({ entry, onClose, onSave }: { entry?: AlgCase; onClose: () => void; onSave: (entry: AlgCase & { puzzle: '3x3' }) => Promise<boolean> }) {
  const [name, setName] = useState(entry?.name ?? '')
  const [solution, setSolution] = useState(entry?.algs[0] ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!name.trim() || !solution.trim()) { setError('Enter a name and a solution.'); return }
    setSaving(true)
    setError('')
    let setup: string
    try {
      const algorithm = new Alg(solution.trim())
      const puzzle = await cube3x3x3.kpuzzle()
      setup = algorithm.invert().toString()
      if (puzzle.algToTransformation(algorithm).isIdentityTransformation()) throw new Error('Solved cube')
    } catch {
      setError('Enter a valid 3×3 solution that changes the cube state.')
      setSaving(false)
      return
    }
    if (!await onSave({ id: entry?.id ?? `trainer-custom-${uid()}`, set: 'oll', puzzle: '3x3', group: CUSTOM_GROUP, name: name.trim(), algs: [solution.trim()], setup, stickering: 'full' })) {
      setError('Could not save this case on this device.')
      setSaving(false)
    }
  }

  return <Modal open onClose={onClose} title={entry ? 'Edit custom trainer' : 'Create custom trainer'} closeDisabled={saving}>
    <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
      <label className="grid gap-1.5 text-sm">Name<Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} /></label>
      <label className="grid gap-1.5 text-sm">3×3 solution<Input className="font-mono" value={solution} onChange={(event) => setSolution(event.target.value)} required maxLength={300} placeholder="R U R' U'" /></label>
      <p className="text-xs text-[var(--app-muted)]">The inverse of the solution is used as the training setup.</p>
      {error && <p className="text-sm text-[var(--app-danger)]" role="alert">{error}</p>}
      <button type="submit" className="btn-primary justify-self-end" disabled={saving}>{saving ? 'Saving…' : 'Save case'}</button>
    </form>
  </Modal>
}

function TrainingSession({ cases, customCases, stats, progress, onClose }: {
  cases: AlgCase[]; customCases: AlgCase[]; stats: Map<string, CaseStat>; progress: Map<string, AlgProgress>; onClose: () => void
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
  const isCustom = current.group === CUSTOM_GROUP

  return (
    <div className="trainer-page trainer-session flex h-full min-h-0 flex-col">
      <header className="timer-page-header trainer-header" aria-label="Training session actions" inert={active}
        onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
        <div className="timer-brand-slot" aria-hidden="true" />
        <div className="trainer-header-set text-sm text-[var(--timer-muted)]">{isCustom ? 'Custom' : current.set.toUpperCase()}</div>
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
                <p className="text-xs">{isCustom ? 'Custom case' : getGroupName(current.set, current.group)}</p>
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
                <span className="text-[var(--timer-muted)]">{attempts.length - index}</span><span>{(isCustom ? customCases.find((entry) => entry.id === attempt.caseId) : getCase(attempt.caseId))?.name}</span><span className="ml-auto font-mono">{timeText(attempt.time)}</span>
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
                <tbody>{(isCustom ? customCases : casesOfSet(current.set)).map((entry) => {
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
              {!locked && !isCustom && <a className="btn-ghost" href={cubeLoreUrl(`/learn/${current.set}/${current.id}`)}>Details</a>}
            </div>
            {showAlg && <AlgText className="mt-2 block leading-relaxed wrap-break-word" alg={chosenAlg(current, progress)} />}
          </section>
        </div>
      </div>
    </div>
  )
}
