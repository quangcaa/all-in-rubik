import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { db, uid } from '../../db/db'
import { useSettings, type TimerInput } from '../../store/settings'
import { useFocusMode } from '../../components/layout/focusMode'
import { useModalCount } from '../../components/Modal'
import { confirmDialog } from '../../components/dialogs'
import { formatTime, parseTimeInput } from '../../lib/format'
import type { Penalty, Solve } from '../../lib/types'
import { useCurrentSession } from './useCurrentSession'
import { useTimer } from './useTimer'
import { nextScramble } from './scramble'
import { ScrambleBar } from './ScrambleBar'
import { ScramblePreview } from './ScramblePreview'
import { TimerDisplay } from './TimerDisplay'
import { StatsPanel } from './StatsPanel'
import { SolveList, setPenalty } from './SolveList'
import { SessionSelector } from './SessionSelector'
import { SmartCubeConnect } from '../bluetooth/SmartCubeConnect'
import { useSmartTimer } from '../bluetooth/useSmartTimer'
import { TimerWorkspace } from './TimerWorkspace'

/** WCA inspection alerts: announce "8 seconds" / "12 seconds", fall back to a beep */
function inspectionAlert(second: 8 | 12) {
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(second === 8 ? 'Eight seconds' : 'Twelve seconds')
    u.lang = 'en-US'
    u.rate = 1.3
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
    return
  }
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    osc.frequency.value = second === 8 ? 660 : 880
    osc.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + (second === 8 ? 0.15 : 0.35))
  } catch {
    // ignore browsers that block audio
  }
}

const INPUT_LABEL: Record<TimerInput, string> = { timer: 'Timer', typing: 'Typing', smartcube: 'Smart cube' }

export default function TimerPage() {
  const settings = useSettings()
  const { sessions, session, solves, times, setCurrent } = useCurrentSession()
  const event = session?.event ?? '333'
  const modalOpen = useModalCount((s) => s.count > 0)
  const setFocus = useFocusMode((s) => s.setFocus)
  // Scramble history for the current event so "Prev" works
  const [history, setHistory] = useState<string[]>([])
  const [index, setIndex] = useState(-1)
  const [loading, setLoading] = useState(true)
  const [scrambleError, setScrambleError] = useState<string | null>(null)
  const scramble = index >= 0 ? history[index] : null
  const reqRef = useRef(0)

  const loadNext = useCallback(() => {
    // Viewing an older scramble: step forward through the history
    if (index < history.length - 1) {
      setScrambleError(null)
      setIndex(index + 1)
      return
    }
    const req = ++reqRef.current
    setLoading(true)
    setScrambleError(null)
    nextScramble(event)
      .then((s) => {
        if (req !== reqRef.current) return
        setHistory((h) => [...h, s].slice(-2))
        setIndex((i) => Math.min(i + 1, 1))
      })
      .catch(() => {
        if (req === reqRef.current) setScrambleError('Could not generate scramble. Press Next to retry.')
      })
      .finally(() => req === reqRef.current && setLoading(false))
  }, [event, history.length, index])

  // Switching events resets the scramble history
  useEffect(() => {
    setHistory([])
    setIndex(-1)
    const req = ++reqRef.current
    setLoading(true)
    setScrambleError(null)
    nextScramble(event)
      .then((s) => {
        if (req !== reqRef.current) return
        setHistory([s])
        setIndex(0)
      })
      .catch(() => {
        if (req === reqRef.current) setScrambleError('Could not generate scramble. Press Next to retry.')
      })
      .finally(() => req === reqRef.current && setLoading(false))
  }, [event])

  const scrambleReady = !!scramble && !loading && !scrambleError
  const scrambleReadyRef = useRef(scrambleReady)
  scrambleReadyRef.current = scrambleReady
  const scrambleRef = useRef(scramble)
  scrambleRef.current = scramble
  const loadNextRef = useRef(loadNext)
  loadNextRef.current = loadNext

  const saveSolve = useCallback(
    async (time: number, penalty: Penalty, extra?: Partial<Solve>) => {
      if (!session || !scrambleReadyRef.current || !scrambleRef.current) return
      const solve: Solve = {
        id: uid(), sessionId: session.id, time, penalty,
        scramble: scrambleRef.current ?? '', createdAt: Date.now(), ...extra,
      }
      await db.solves.add(solve)
      loadNextRef.current()
    },
    [session],
  )

  const mode = settings.timerInput
  const timer = useTimer({
    inspection: settings.inspection && !['333bf', '444bf', '555bf', '333mbf', '333fm'].includes(event),
    holdTime: settings.holdTime,
    enabled: mode === 'timer' && !modalOpen && scrambleReady,
    onFinish: (t, p) => saveSolve(t, p),
    onInspectionAlert: settings.inspectionAlerts ? inspectionAlert : undefined,
  })
  const smart = useSmartTimer({
    scramble,
    enabled: mode === 'smartcube' && !modalOpen && scrambleReady,
    onFinish: (r) => saveSolve(r.time, 'none', { moves: r.moves, moveTimes: r.moveTimes }),
  })
  const active = mode === 'timer' ? timer.phase !== 'idle' && timer.phase !== 'stopped' : mode === 'smartcube' && smart.phase === 'running'
  useEffect(() => {
    setFocus(active)
    return () => setFocus(false)
  }, [active, setFocus])
  const lastSolve = solves[solves.length - 1]
  const smartTime = smart.phase === 'scrambling' || smart.phase === 'ready' || (smart.phase === 'done' && settings.zeroOutAfterSolve) ? 0 : smart.elapsed
  const smartText = smart.phase === 'running' && settings.runningDisplay === 'hidden' ? 'Solving' : smart.phase === 'running' && settings.runningDisplay === 'seconds' ? String(Math.floor(smartTime / 1000)) : formatTime(smartTime, settings.precision)

  // Shortcuts: Ctrl+1/2/3 set the last solve penalty, Ctrl+Z deletes it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen || !(e.ctrlKey || e.metaKey) || !lastSolve) return
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return
      const map: Record<string, Penalty> = { '1': 'none', '2': '+2', '3': 'DNF' }
      if (map[e.key]) {
        e.preventDefault()
        setPenalty(lastSolve.id, map[e.key])
      } else if (e.key.toLowerCase() === 'z') {
        e.preventDefault()
        void (async () => { if (!settings.confirmBeforeDelete || await confirmDialog('Delete the most recent solve? This cannot be undone.')) await db.solves.delete(lastSolve.id) })()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lastSolve, modalOpen, settings.confirmBeforeDelete])

  return (
    <div className="timer-page min-h-full min-w-0">
      <header inert={active} className={`timer-page-header ${active ? 'invisible' : ''}`}>
        <Link className="cube-desk-brand" to="/learn" aria-label="AIRTimer">
          <img src="/brand/air-timer-horizontal-light.svg" alt="" width="1123" height="304" className="h-8 w-auto dark:hidden" />
          <img src="/brand/air-timer-horizontal-dark.svg" alt="" width="1123" height="304" className="hidden h-8 w-auto dark:block" />
        </Link>
        <SessionSelector sessions={sessions} session={session} onSelect={setCurrent} />
        <div className="flex flex-wrap items-center gap-2">
          <div className="timer-input-switch" role="group" aria-label="Timer input method">
            {(Object.keys(INPUT_LABEL) as TimerInput[]).map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => settings.set('timerInput', m)} className={mode === m ? 'is-selected' : ''}>
                {INPUT_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <nav className="cube-desk-nav" aria-label="Main navigation"><Link to="/stats">Statistics</Link><Link to="/learn">Learn</Link><Link to="/settings">Settings</Link></nav>
      </header>
      <TimerWorkspace active={active} widgets={{
        scramble: <div className="p-4"><ScrambleBar scramble={scramble} loading={loading} error={scrambleError} manual={event === 'other'} fontSize={settings.scrambleFontSize} canPrev={index > 0} onPrev={() => { ++reqRef.current; setLoading(false); setScrambleError(null); setIndex((i) => Math.max(0, i - 1)) }} onNext={loadNext} onSetCustom={(s) => { ++reqRef.current; setLoading(false); setScrambleError(null); setHistory(scramble ? [scramble, s] : [s]); setIndex(scramble ? 1 : 0) }} /></div>,
        timer: <div className="flex min-h-full min-w-0 flex-1 flex-col [container-type:inline-size]">
          {mode === 'timer' && <div className="no-select flex flex-1 cursor-pointer flex-col items-center justify-center gap-4 px-4 py-4" onTouchStart={(e) => { if (modalOpen || !scrambleReady) return; e.preventDefault(); timer.press() }} onTouchEnd={(e) => { if (modalOpen) return; e.preventDefault(); timer.release() }} onTouchCancel={(e) => { if (modalOpen) return; e.preventDefault(); timer.release() }}>
            <p className="timer-state-label">{timer.phase === 'running' ? 'Solving' : timer.inInspection ? 'Inspection' : timer.phase === 'ready' ? 'Release to start' : timer.phase === 'holding' ? 'Keep holding' : lastSolve && !settings.zeroOutAfterSolve ? 'Last solve' : 'Ready when you are'}</p>
            <TimerDisplay containerSized phase={timer.phase} elapsed={timer.elapsed} inspectionLeft={timer.inspectionLeft} inspectionState={timer.inspectionState} precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={lastSolve ? { time: lastSolve.time, penalty: lastSolve.penalty } : null} inInspection={timer.inInspection} zeroOutAfterSolve={settings.zeroOutAfterSolve} timerSize={settings.timerSize} />
            {lastSolve && !active && <div className="timer-last-penalties" role="group" aria-label="Latest solve penalty" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} onTouchCancel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}>
              {(['+2', 'DNF'] as const).map((penalty) => <button key={penalty} type="button" className={penalty === '+2' ? 'penalty-plus-two' : 'penalty-dnf'} aria-pressed={lastSolve.penalty === penalty} onClick={() => setPenalty(lastSolve.id, lastSolve.penalty === penalty ? 'none' : penalty)}>{penalty}</button>)}
            </div>}
            {!active && <div className="timer-start-hint"><p>Hold <kbd>Space</kbd> until green, then release</p><span>or touch and hold the timer</span></div>}
          </div>}
          {mode === 'typing' && <TypingInput precision={settings.precision} requireDecimal={settings.manualEntryRequireDecimal} timerSize={settings.timerSize} onSubmit={(t, p) => saveSolve(t, p)} />}
          {mode === 'smartcube' && <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-8">
            <SmartCubeConnect />
            {smart.connected && <>
              <div style={{ '--timer-scale': settings.timerSize / 100, '--timer-fit': `${140 / smartText.length}cqw` } as CSSProperties} className={`smart-timer-digits max-w-full font-mono font-semibold tabular-nums tracking-tight ${smart.phase === 'ready' ? 'text-emerald-500' : smart.phase === 'scrambling' ? 'text-slate-400' : ''}`}>{smartText}</div>
              <p className="text-center text-sm text-slate-500">
                {smart.phase === 'scrambling' && 'Scramble the cube as shown above. The timer is ready when the state matches.'}
                {smart.phase === 'ready' && 'Ready! The timer starts on your first move.'}
                {smart.phase === 'running' && `${smart.moveCount} moves`}
                {smart.phase === 'done' && `Done · ${smart.moveCount} moves · ${(smart.moveCount / (smart.elapsed / 1000)).toFixed(2)} TPS`}
              </p>
              {smart.phase === 'scrambling' && <button className="btn-ghost border border-slate-300 dark:border-slate-700" onClick={smart.forceReady}>Skip scramble check</button>}
            </>}
          </div>}
        </div>,
        preview: <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">{settings.scramblePreview === 'off' ? <p className="text-center text-sm text-slate-500">Scramble preview is off. Enable 2D or 3D preview in Settings.</p> : scramble ? <ScramblePreview event={event} scramble={scramble} mode={settings.scramblePreview} /> : <p className="text-sm text-slate-500">Waiting for a scramble…</p>}</div>,
        history: <div className="flex min-h-0 flex-1 flex-col p-2"><SolveList solves={solves} times={times} precision={settings.precision} event={event} /></div>,
        stats: <StatsPanel solves={solves} times={times} averages={settings.averages} precision={settings.precision} />,
      }} />
      <footer className={`timer-shortcuts ${active ? 'invisible' : ''}`} inert={active}>
        <span><kbd>Esc</kbd> Cancel</span><span><kbd>Ctrl 1 / 2 / 3</kbd> Penalty</span><span><kbd>Ctrl Z</kbd> Delete last</span>
        <span className="timer-storage-note">Saved locally on this device</span>
      </footer>
    </div>
  )
}

function TypingInput({ precision, requireDecimal, timerSize, onSubmit }: { precision: 2 | 3; requireDecimal: boolean; timerSize: number; onSubmit: (time: number, penalty: Penalty) => void }) {
  const [value, setValue] = useState('')
  const parsed = parseTimeInput(value, requireDecimal)
  return (
    <form className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-10" onSubmit={(e) => { e.preventDefault(); if (!parsed) return; onSubmit(parsed.time, parsed.penalty); setValue('') }}>
      <input autoFocus aria-label="Manual solve time" aria-describedby="manual-time-hint" aria-invalid={!!value && !parsed} style={{ fontSize: `${2.25 * timerSize / 100}rem` }} className="input h-auto w-72 max-w-full py-2 text-center font-mono" inputMode="decimal" placeholder="12.34" value={value} onChange={(e) => setValue(e.target.value)} />
      <p id="manual-time-hint" className="max-w-md text-center text-xs text-slate-500">{value && !parsed ? requireDecimal ? 'Enter a time with a decimal point, or DNF.' : 'Invalid' : parsed ? `Will save: ${parsed.penalty === 'DNF' ? 'DNF' : formatTime(parsed.time + (parsed.penalty === '+2' ? 2000 : 0), precision)}${parsed.penalty === '+2' ? '+' : ''}` : `Enter as 12.34, ${requireDecimal ? '' : '1234, '}1:02.34, add "+" for +2, or DNF. Press Enter to save.`}</p>
    </form>
  )
}
