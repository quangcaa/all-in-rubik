import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { TwistyCube, type TwistyCubeHandle } from '../../components/cube/TwistyCube'
import { confirmDialog } from '../../components/dialogs'
import { useModalCount } from '../../components/Modal'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { Switch } from '../../components/ui/switch'
import { casesOfSet, getCase, getGroupName, groupsOfSet, stickeringOfSet, type AlgCase } from '../../data/algs'
import { db, uid } from '../../db/db'
import { formatTime } from '../../lib/format'
import type { AlgSetId } from '../../lib/types'
import { useShallow } from 'zustand/react/shallow'
import { useSettings } from '../../store/settings'
import { TimerDisplay } from '../timer/TimerDisplay'
import { useTimer } from '../timer/useTimer'
import { AlgText, useAlgProgressMap } from '../learn/shared'
import { buildChoices, pickWeighted, statsByCase, type CaseStat } from './trainerLogic'

const SET_IDS: AlgSetId[] = ['f2l', 'oll', 'pll']
const MODE_LABEL = { timed: 'Timed', recognition: 'Recognition' } as const
const CHIP_ACTIVE = 'bg-[var(--app-accent)] text-white'
const CHIP_IDLE = 'bg-[var(--app-surface-raised)] text-[var(--app-muted)]'
type TrainerMode = keyof typeof MODE_LABEL

export default function TrainerPage() {
  const settings = useSettings(useShallow((s) => ({ holdTime: s.holdTime, precision: s.precision, runningDisplay: s.runningDisplay })))
  const modalOpen = useModalCount((s) => s.count > 0)
  const progressMap = useAlgProgressMap()
  const [params, setParams] = useSearchParams()
  const focusId = params.get('case')
  const focusCase = focusId ? getCase(focusId) : undefined

  const [setId, setSetId] = useState<AlgSetId>(() => (focusId ? (getCase(focusId)?.set ?? 'oll') : 'oll'))
  const [group, setGroup] = useState('all')
  const [onlyUnlearned, setOnlyUnlearned] = useState(false)
  const [mode, setMode] = useState<TrainerMode>('timed')

  const [current, setCurrent] = useState<AlgCase | null>(null)
  const [choices, setChoices] = useState<AlgCase[]>([])
  const [answer, setAnswer] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<number | null>(null)
  const [sessionTimes, setSessionTimes] = useState<number[]>([])
  const [showAlg, setShowAlg] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const savingRef = useRef(false)
  const pendingResult = useRef<Parameters<typeof db.trainerResults.add>[0] | null>(null)
  const timedCaseRef = useRef<AlgCase | null>(null)
  const cubeRef = useRef<TwistyCubeHandle>(null)
  const recognitionStarted = useRef<number | null>(null)
  const [promptReady, setPromptReady] = useState(false)
  const [promptVersion, setPromptVersion] = useState(0)

  const results = useLiveQuery(() => db.trainerResults.orderBy('createdAt').reverse().limit(5000).toArray(), [])
  const stats = useMemo(() => statsByCase(results ?? []), [results])
  const setCases = casesOfSet(setId)

  // Lọc danh sách case theo bộ / nhóm / trạng thái học
  const pool = useMemo(() => {
    if (focusCase) return [focusCase]
    let list = setCases
    if (group !== 'all') list = list.filter((c) => c.group === group)
    if (onlyUnlearned) list = list.filter((c) => (progressMap.get(c.id)?.status ?? 'unknown') !== 'learned')
    return list
  }, [focusCase, setCases, group, onlyUnlearned, progressMap])

  // Đồng bộ bộ đang chọn khi mở từ trang chi tiết case
  useEffect(() => {
    const c = focusId ? getCase(focusId) : undefined
    if (c) setSetId(c.set)
  }, [focusId])

  useEffect(() => {
    setGroup('all')
  }, [setId])

  const poolRef = useRef(pool)
  poolRef.current = pool
  const statsRef = useRef(stats)
  statsRef.current = stats
  const currentRef = useRef(current)
  currentRef.current = current
  const answerRef = useRef(answer)
  answerRef.current = answer

  // Hẹn giờ chuyển case, huỷ khi đổi bộ lọc
  const scheduled = useRef<number[]>([])
  const clearScheduled = () => {
    for (const id of scheduled.current) window.clearTimeout(id)
    scheduled.current = []
  }
  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      scheduled.current = scheduled.current.filter((x) => x !== id)
      fn()
    }, ms)
    scheduled.current.push(id)
  }
  useEffect(() => clearScheduled, [])

  const advance = useCallback(() => {
    if (savingRef.current || pendingResult.current) return
    recognitionStarted.current = null
    setSaveError(null)
    setPromptReady(false)
    setPromptVersion((v) => v + 1)
    const p = poolRef.current
    if (p.length === 0) {
      setCurrent(null)
      setChoices([])
      return
    }
    const next = pickWeighted(p, statsRef.current, currentRef.current?.id) ?? p[0]
    setCurrent(next)
    setChoices(buildChoices(next, p, casesOfSet(next.set)))
    answerRef.current = null
    setAnswer(null)
  }, [])

  useEffect(() => {
    recognitionStarted.current = null
    setPromptReady(false)
    if (mode !== 'recognition' || !current) return
    let cancelled = false
    let frame = 0
    const hasSvg = (root: Element | ShadowRoot): boolean => {
      if (root instanceof Element && root.shadowRoot && hasSvg(root.shadowRoot)) return true
      if (root.querySelector('svg')) return true
      return Array.from(root.querySelectorAll('*')).some((el) => el.shadowRoot && hasSvg(el.shadowRoot))
    }
    const waitForPrompt = async () => {
      const player = cubeRef.current?.player
      if (!player) return
      try {
        await player.experimentalModel.legacyPosition.get()
        if (cancelled) return
        const check = () => {
          if (cancelled) return
          if (!hasSvg(player)) {
            frame = requestAnimationFrame(check)
            return
          }
          frame = requestAnimationFrame(() => {
            if (cancelled) return
            recognitionStarted.current = performance.now()
            setPromptReady(true)
          })
        }
        frame = requestAnimationFrame(check)
      } catch {
        if (!cancelled) setSaveError('Could not load the case prompt. Choose Next case to retry.')
      }
    }
    void waitForPrompt()
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [current, mode, promptVersion])

  // Danh sách case thay đổi: giữ case hiện tại nếu vẫn còn trong phạm vi
  useEffect(() => {
    if (timedCaseRef.current || savingRef.current || pendingResult.current) return
    if (pool.length === 0) {
      setCurrent(null)
      setChoices([])
      return
    }
    const cur = currentRef.current
    if (cur && pool.some((c) => c.id === cur.id)) return
    clearScheduled()
    advance()
  }, [pool, advance])

  const finishTimedRef = useRef<(time: number) => void>(() => {})
  const timer = useTimer({
    inspection: false,
    holdTime: settings.holdTime,
    enabled: mode === 'timed' && !!current && !modalOpen && !saving && !saveError,
    onFinish: (time) => finishTimedRef.current(time),
  })

  const timerActive = timer.phase !== 'idle' && timer.phase !== 'stopped'
  const controlsLocked = timerActive || saving || !!pendingResult.current
  useEffect(() => {
    if (timerActive) {
      timedCaseRef.current ??= currentRef.current
      clearScheduled()
    } else if (!savingRef.current && !pendingResult.current) {
      timedCaseRef.current = null
    }
  }, [timerActive])

  // Reset khi đổi bộ / chế độ / case luyện riêng
  useEffect(() => {
    clearScheduled()
    timer.cancel()
    setLastResult(null)
    setSessionTimes([])
    setAnswer(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId, mode, focusId])

  const saveResult = async () => {
    const result = pendingResult.current
    if (!result || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setSaveError(null)
    try {
      await db.trainerResults.add(result)
      pendingResult.current = null
      timedCaseRef.current = null
      if (result.mode === 'timed') {
        setLastResult(result.time)
        setSessionTimes((prev) => [...prev, result.time].slice(-200))
      }
      schedule(() => advance(), result.mode === 'timed' ? 250 : result.correct ? 550 : 1500)
    } catch {
      setSaveError('Could not save this attempt. Retry before continuing.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  finishTimedRef.current = (time: number) => {
    const c = timedCaseRef.current ?? currentRef.current
    if (!c || savingRef.current || pendingResult.current || time <= 0) return
    pendingResult.current = { id: uid(), caseId: c.id, time, createdAt: Date.now(), mode: 'timed' }
    timer.cancel()
    void saveResult()
  }

  const answerRecognition = (choice: AlgCase) => {
    const c = currentRef.current
    const started = recognitionStarted.current
    if (!c || started === null || answerRef.current || savingRef.current || pendingResult.current) return
    const correct = choice.id === c.id
    const time = performance.now() - started
    answerRef.current = choice.id
    setAnswer(choice.id)
    pendingResult.current = { id: uid(), caseId: c.id, time, createdAt: Date.now(), mode: 'recognition', correct }
    void saveResult()
  }

  const answerFromKeyboard = useEffectEvent((choice: AlgCase) => answerRecognition(choice))

  // Phím 1–4 chọn đáp án khi luyện nhận diện
  useEffect(() => {
    if (mode !== 'recognition' || !current || modalOpen) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
      const n = Number(e.key)
      if (n >= 1 && n <= choices.length) {
        e.preventDefault()
        answerFromKeyboard(choices[n - 1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, current, choices, modalOpen])

  const chosenAlg = (c: AlgCase) => {
    const p = progressMap.get(c.id)
    if (p?.customAlg) return p.customAlg
    return c.algs[Math.min(p?.chosenAlg ?? 0, c.algs.length - 1)]
  }

  const sessionMean = sessionTimes.length ? sessionTimes.reduce((a, b) => a + b, 0) / sessionTimes.length : 0
  const sessionBest = sessionTimes.length ? sessionTimes.reduce((a, b) => (b < a ? b : a)) : 0

  // Thống kê theo case trong bộ đang chọn
  const rows = useMemo(() => {
    const ids = new Set(setCases.map((c) => c.id))
    const out: { c: AlgCase; s: CaseStat }[] = []
    for (const [id, s] of stats) {
      if (!ids.has(id)) continue
      const c = getCase(id)
      if (c) out.push({ c, s })
    }
    return out.sort((a, b) => b.s.attempts - a.s.attempts)
  }, [stats, setCases])

  const recognitionRow = useMemo(() => {
    const ids = new Set(setCases.map((c) => c.id))
    let attempts = 0
    let correct = 0
    for (const [id, s] of stats) {
      if (!ids.has(id)) continue
      attempts += s.recognition
      correct += s.correct
    }
    return { attempts, correct, rate: attempts ? Math.round((correct / attempts) * 100) : 0 }
  }, [stats, setCases])

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-4 p-4 pb-0">
      <header className="flex shrink-0 flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold">Algorithm trainer</h1>
        {focusCase && (
          <span className="chip flex items-center gap-2 bg-[var(--app-accent)] text-white">
            Training: {focusCase.name}
            <button disabled={controlsLocked} onClick={() => setParams({})} aria-label="Clear case filter" className="icon-action font-bold [--action-fg:white] [--action-hover-fg:white]">
              ✕
            </button>
          </span>
        )}
      </header>

      <section className="card flex shrink-0 flex-wrap items-center gap-2">
        <span className="text-sm text-[var(--app-muted)]">Set:</span>
        {SET_IDS.map((id) => (
          <button
            key={id}
            disabled={!!focusCase || controlsLocked}
            onClick={() => setSetId(id)}
            className={`chip ${setId === id ? CHIP_ACTIVE : CHIP_IDLE} disabled:opacity-50`}
          >
            {id.toUpperCase()}
          </button>
        ))}
        <NavbarDropdown label="Case group" value={group} disabled={!!focusCase || controlsLocked} onChange={setGroup}
          options={[{ value: 'all', label: `All groups (${setCases.length})` }, ...groupsOfSet(setId).map((g) => ({ value: g.id, label: g.name }))]} />
        <label className={`flex items-center gap-1 text-sm ${focusCase ? 'opacity-50' : ''}`}>
          <Switch checked={onlyUnlearned} disabled={!!focusCase || controlsLocked} onCheckedChange={setOnlyUnlearned} />
          Only unlearned cases
        </label>
        <div className="ml-auto flex items-center gap-1">
          <span className="text-sm text-[var(--app-muted)]">Mode:</span>
          {(Object.keys(MODE_LABEL) as TrainerMode[]).map((m) => (
            <button
              key={m}
              disabled={controlsLocked}
              onClick={() => setMode(m)}
              className={`chip ${mode === m ? CHIP_ACTIVE : CHIP_IDLE}`}
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>
      </section>

      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto overscroll-contain pb-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
        <section className="card space-y-3 lg:overflow-y-auto">
          {saving && <p role="status">Saving attempt…</p>}
          {saveError && <div role="alert"><p>{saveError}</p>{pendingResult.current && <button disabled={saving} onClick={() => void saveResult()}>Retry save</button>}</div>}
          {!current ? (
            <div className="py-16 text-center text-[var(--app-muted)]">
              <p>No cases match the current filters.</p>
              <button
                className="mt-2 text-[var(--app-accent)] underline"
                onClick={() => {
                  setOnlyUnlearned(false)
                  setGroup('all')
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="mx-auto aspect-square w-full max-w-[min(24rem,40dvh)] overflow-hidden rounded-lg bg-[var(--app-surface-raised)]">
                <TwistyCube
                  key={`${current.id}/${promptVersion}/${mode}`}
                  ref={cubeRef}
                  alg=""
                  setupAlg={current.setup ?? ''}
                  setupAnchor="end"
                  stickering={current.stickering ?? stickeringOfSet(current.set)}
                  visualization={current.set === 'f2l' ? '2D' : 'experimental-2D-LL'}
                />
              </div>

              {mode === 'timed' ? (
                <div className="text-center">
                  <h2 className="text-lg font-semibold">{current.name}</h2>
                  <p className="text-xs text-[var(--app-muted)]">{getGroupName(current.set, current.group)}</p>
                </div>
              ) : (
                <p className="text-center text-sm text-[var(--app-muted)]">
                  {answer
                    ? answer === current.id
                      ? 'Correct!'
                      : `Wrong — answer: ${current.name}`
                    : promptReady ? 'Which case is this?' : 'Loading case…'}
                </p>
              )}

              {mode === 'timed' ? (
                <>
                  <p className="text-center text-xs text-[var(--app-muted)]">Self-reported physical cube time. Moves and solve correctness are not verified.</p>
                  <div
                    className="no-select flex cursor-pointer flex-col items-center gap-2 py-2"
                    onTouchStart={(e) => {
                      e.preventDefault()
                      timer.press()
                    }}
                    onTouchEnd={(e) => {
                      e.preventDefault()
                      timer.release()
                    }}
                  >
                    <TimerDisplay
                      phase={timer.phase}
                      elapsed={timer.elapsed}
                      clock={timer.clock}
                      inspectionLeft={0}
                      inspectionState="none"
                      precision={settings.precision}
                      runningDisplay={settings.runningDisplay}
                      lastResult={lastResult != null ? { time: lastResult, penalty: 'none' } : null}
                      inInspection={false}
                    />
                  </div>
                  {sessionTimes.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 text-sm">
                      <span className={`chip ${CHIP_IDLE}`}>{sessionTimes.length} self-reported attempts</span>
                      <span className={`chip ${CHIP_IDLE}`}>Avg {formatTime(sessionMean, settings.precision)}</span>
                      <span className="chip bg-[var(--app-success-soft)] text-[var(--app-success)]">
                        Best {formatTime(sessionBest, settings.precision)}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      className="btn-ghost"
                      disabled={controlsLocked}
                      onClick={() => {
                        clearScheduled()
                        advance()
                      }}
                    >
                      Next case
                    </button>
                    <button className="btn-ghost" onClick={() => setShowAlg((v) => !v)}>
                      {showAlg ? 'Hide algorithm' : 'Show algorithm'}
                    </button>
                    <Link className="btn-ghost" to={`/learn/${current.set}/${current.id}`}>
                      Details
                    </Link>
                  </div>
                  {showAlg && (
                    <p className="text-center">
                      <AlgText alg={chosenAlg(current)} />
                    </p>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {choices.map((c, i) => {
                      const picked = answer === c.id
                      const isCorrect = c.id === current.id
                      const cls = !answer
                        ? 'border-[var(--app-border)] hover:border-[var(--app-accent)]'
                        : isCorrect
                          ? 'border-[var(--app-success)] bg-[var(--app-success-soft)]'
                          : picked
                            ? 'border-[var(--app-danger)] bg-[var(--app-danger-soft)]'
                            : 'border-[var(--app-border)] opacity-60'
                      return (
                        <button
                          key={c.id}
                          disabled={!!answer || !promptReady || saving}
                          onClick={() => answerRecognition(c)}
                          className={`rounded-lg border p-2 text-left transition-colors ${cls}`}
                        >
                          <span className="mr-1 text-xs text-[var(--app-muted)]">{i + 1}.</span>
                          {c.name}
                        </button>
                      )
                    })}
                  </div>
                  <div className="flex justify-center gap-2">
                    <button
                      className="btn-ghost"
                      disabled={controlsLocked}
                      onClick={() => {
                        clearScheduled()
                        advance()
                      }}
                    >
                      Next case
                    </button>
                    <Link className="btn-ghost" to={`/learn/${current.set}/${current.id}`}>
                      Details
                    </Link>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <aside className="space-y-3 lg:min-h-0 lg:overflow-y-auto">
          <section className="card space-y-2 text-sm">
            <h2 className="font-semibold">Training progress</h2>
            <div className="flex flex-wrap gap-2">
              <span className={`chip ${CHIP_IDLE}`}>{rows.length} cases with data</span>
              <span className={`chip ${CHIP_IDLE}`}>
                Recognition accuracy {recognitionRow.rate}% ({recognitionRow.correct}/{recognitionRow.attempts})
              </span>
            </div>
            <p className="text-xs text-[var(--app-muted)]">
              Unlearned cases, frequently misrecognized cases, and cases slower than average are picked more often.
            </p>
            {results && results.length > 0 && (
              <button
                className="btn-ghost text-[var(--app-danger)]"
                onClick={async () => {
                  if (await confirmDialog('Delete all trainer history? This cannot be undone.', 'Clear trainer history')) await db.trainerResults.clear()
                }}
              >
                Clear trainer history
              </button>
            )}
          </section>

          <section className="card">
            <h2 className="mb-2 font-semibold">By case — {setId.toUpperCase()}</h2>
            {rows.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--app-muted)]">No trainer data for this set yet.</p>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[var(--app-surface)] text-left text-[var(--app-muted)]">
                    <tr>
                      <th className="py-1">Case</th>
                      <th className="text-right">Attempts</th>
                      <th className="text-right">Correct</th>
                      <th className="text-right">Best</th>
                      <th className="text-right">Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ c, s }) => (
                      <tr key={c.id} className="border-t border-[var(--app-border)]">
                        <td className="py-1">
                          <Link to={`/learn/${c.set}/${c.id}`} className="hover:text-[var(--app-accent)] hover:underline">
                            {c.name}
                          </Link>
                        </td>
                        <td className="text-right font-mono">{s.attempts}</td>
                        <td className="text-right font-mono">{s.recognition > 0 ? `${s.correct}/${s.recognition}` : '-'}</td>
                        <td className="text-right font-mono text-[var(--app-success)]">
                          {Number.isFinite(s.best) ? formatTime(s.best, settings.precision) : '-'}
                        </td>
                        <td className="text-right font-mono">{s.timed > 0 ? formatTime(s.mean, settings.precision) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
