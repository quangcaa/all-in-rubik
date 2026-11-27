import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigationDrawer } from '../../components/layout/navigationDrawer'
import { db, uid } from '../../db/db'
import { useSettings, type TimerInput } from '../../store/settings'
import { useFocusMode } from '../../components/layout/focusMode'
import { useModalCount } from '../../components/Modal'
import { confirmDialog } from '../../components/dialogs'
import { eventInfo } from '../../lib/events'
import { TypingInput } from './typing-input'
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
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { SmartCubeConnect } from '../bluetooth/SmartCubeConnect'
import { useSmartTimer } from '../bluetooth/useSmartTimer'
import { TimerWorkspace } from './TimerWorkspace'
import { INPUT_METHODS } from './input-methods'
import { useHardwareTimer } from './use-hardware-timer'
import { HardwareTimerControls } from './hardware-timer-controls'
import { TimerActionsMenu } from './TimerActionsMenu'
import { FullscreenIcon, TimerIcon } from '../../components/layout/icons'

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

export default function TimerPage() {
  const navigation = useNavigationDrawer()
  const settings = useSettings()
  const { sessions, session, solves, times, setCurrent } = useCurrentSession()
  const event = session?.event ?? '333'
  const modalOpen = useModalCount((s) => s.count > 0)
  const setFocus = useFocusMode((s) => s.setFocus)
  const manualFocus = useFocusMode((s) => s.manualFocus)
  const setManualFocus = useFocusMode((s) => s.setManualFocus)
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const [fullscreenError, setFullscreenError] = useState<string | null>(null)
  useEffect(() => {
    const change = () => {
      setFullscreen(!!document.fullscreenElement)
      setFullscreenError(null)
    }
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  const exitFullscreen = async () => {
    setFullscreenError(null)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      setFullscreenError('Could not exit full screen. Please try again.')
    }
  }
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

  const [saving, setSaving] = useState(false)
  const [unsaved, setUnsaved] = useState<Solve | null>(null)
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])
  const saveBusyRef = useRef(false)
  const persistSolve = useCallback(async (solve: Solve) => {
    if (saveBusyRef.current) throw new Error('A save is already in progress')
    saveBusyRef.current = true
    setSaving(true)
    try {
      // Reusing this ID makes retry safe even after an ambiguous storage error.
      await db.solves.put(solve)
      setUnsaved(null)
      scrambleReadyRef.current = false
      loadNextRef.current()
    } finally {
      saveBusyRef.current = false
      setSaving(false)
    }
  }, [])
  const saveSolve = useCallback(
    async (time: number, penalty: Penalty, extra?: Partial<Solve>, automatic = false) => {
      if (!session || !scrambleReadyRef.current || !scrambleRef.current) throw new Error('Wait for the scramble')
      const solve: Solve = {
        ...extra, id: uid(), sessionId: session.id, time, penalty,
        scramble: scrambleRef.current, createdAt: Date.now(),
      }
      try { await persistSolve(solve) }
      catch (error) {
        if (automatic) setUnsaved(solve)
        else throw error
      }
    }, [session, persistSolve],
  )

  const mode = settings.timerInput
  const inspectionEnabled = settings.inspection && !['333bf', '444bf', '555bf', '333mbf', '333fm'].includes(event)
  const timer = useTimer({
    inspection: inspectionEnabled,
    holdTime: settings.holdTime,
    enabled: mode === 'timer' && !!session && !modalOpen && scrambleReady && !saving && !unsaved,
    onFinish: (t, p) => { void saveSolve(t, p, undefined, true) },
    onInspectionAlert: settings.inspectionAlerts ? inspectionAlert : undefined,
  })
  const smartCompatible = eventInfo(event).puzzle === '3x3x3' && event !== '333fm' && event !== '333mbf'
  const smart = useSmartTimer({
    scramble,
    enabled: mode === 'smartcube' && !!session && smartCompatible && !modalOpen && scrambleReady && !saving && !unsaved,
    onFinish: (r) => { void saveSolve(r.time, 'none', { moves: r.moves, moveTimes: r.moveTimes }, true) },
  })
  const hardwareMode = mode === 'stackmat' || mode === 'smarttimer'
  const inspectionIndicatorVisible = inspectionEnabled && (mode === 'timer' || hardwareMode)
  const hardware = useHardwareTimer({
    mode, inspection: inspectionEnabled,
    enabled: hardwareMode && !!session && !modalOpen && scrambleReady && !saving && !unsaved,
    onFinish: (time, penalty) => saveSolve(time, penalty, undefined, true),
    onInspectionAlert: settings.inspectionAlerts ? inspectionAlert : undefined,
  })
  const active = mode === 'timer' ? timer.phase !== 'idle' && timer.phase !== 'stopped'
    : hardwareMode ? hardware.phase !== 'idle' && hardware.phase !== 'stopped'
    : mode === 'smartcube' && smart.phase === 'running'
  useEffect(() => {
    setFocus(active)
    return () => setFocus(false)
  }, [active, setFocus])
  useEffect(() => {
    const onFocusKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || modalOpen || active || saving || unsaved || e.ctrlKey || e.metaKey || e.shiftKey || e.key.toLowerCase() !== 'f') return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, button, a, [contenteditable="true"], [role="menu"]')) return
      e.preventDefault()
      setManualFocus(!manualFocus)
    }
    window.addEventListener('keydown', onFocusKey)
    return () => window.removeEventListener('keydown', onFocusKey)
  }, [active, saving, unsaved, modalOpen, manualFocus, setManualFocus])
  const displayedResultRef = useRef<{ sessionId: string | undefined; solve: Solve | undefined }>({ sessionId: undefined, solve: undefined })
  const latestSolve = solves[solves.length - 1]
  if (displayedResultRef.current.sessionId !== session?.id) {
    displayedResultRef.current = { sessionId: session?.id, solve: latestSolve }
  }
  const previousResult = displayedResultRef.current.solve
  const updatedResult = previousResult && solves.find((solve) => solve.id === previousResult.id)
  if (!previousResult || (latestSolve && latestSolve.createdAt > previousResult.createdAt)) {
    displayedResultRef.current.solve = latestSolve
  } else if (updatedResult) {
    displayedResultRef.current.solve = updatedResult
  }
  const displaySolve = unsaved ?? displayedResultRef.current.solve
  const lastSolve = displaySolve && solves.find((solve) => solve.id === displaySolve.id)

  // Shortcuts: Ctrl+1/2/3 set the last solve penalty, Ctrl+Z deletes it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (active || saving || unsaved || modalOpen || !(e.ctrlKey || e.metaKey) || !lastSolve) return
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
  }, [lastSolve, modalOpen, active, saving, unsaved, settings.confirmBeforeDelete])

  return (
    <div className={`timer-page min-h-full min-w-0${manualFocus ? ' timer-page-focus' : ''}`}>
      {manualFocus && <button type="button" className="timer-focus-exit" aria-label="Exit focus mode" title="Exit focus mode" onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} onClick={() => setManualFocus(false)}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m6 6 12 12M6 18 18 6" /></svg></button>}
      <header hidden={manualFocus} inert={active || manualFocus || saving || !!unsaved} className={`timer-page-header ${active ? 'invisible' : ''}`}>
        <div className="timer-brand-group">
          <button type="button" className="timer-platform-brand" onClick={navigation.openDrawer} aria-label="AIR — Open navigation" aria-haspopup="dialog" aria-expanded={navigation.open} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}>
            <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
            <svg className="timer-platform-brand-chevron" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
          </button>
          <span className="timer-product-brand text-sm font-semibold">AIRTimer</span>
        </div>
        <SessionSelector sessions={sessions} session={session} onSelect={setCurrent} />
        <div className="flex flex-wrap items-center gap-2">
          <NavbarDropdown label="Timer input method" value={mode} onChange={(value) => settings.set('timerInput', value as TimerInput)}
            options={INPUT_METHODS.map(({ value, label }) => ({ value, label, disabled: value === 'smartcube' && !smartCompatible }))} />
          <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-[var(--timer-border)] transition-colors has-[button:focus-visible]:border-[var(--app-accent)] has-[button[aria-expanded=true]]:border-[var(--app-accent)] [&>button]:!rounded-none [&>button[aria-haspopup]]:!border-0 [&>button]:!ring-0 [&>button]:!shadow-none">
            <button type="button" data-visible={fullscreen} disabled={!fullscreen} tabIndex={fullscreen ? 0 : -1} aria-hidden={!fullscreen} aria-label="Exit full screen" className="timer-inspection-indicator" onClick={() => { void exitFullscreen() }} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}><FullscreenIcon /></button>
            <button type="button" data-visible={inspectionIndicatorVisible} disabled={!inspectionIndicatorVisible} tabIndex={inspectionIndicatorVisible ? 0 : -1} aria-hidden={!inspectionIndicatorVisible} aria-label="Disable inspection" className="timer-inspection-indicator" onClick={() => settings.set('inspection', false)} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}><TimerIcon /></button>
            <TimerActionsMenu />
          </div>
          {fullscreenError && <span role="status" className="timer-actions-error">{fullscreenError}</span>}
        </div>
      </header>
      <TimerWorkspace active={active} focused={manualFocus} busy={saving || !!unsaved} widgets={{
        scramble: <div className="p-4"><ScrambleBar focused={manualFocus} scramble={scramble} loading={loading} error={scrambleError} manual={event === 'other'} fontSize={settings.scrambleFontSize} canPrev={index > 0} onPrev={() => { ++reqRef.current; setLoading(false); setScrambleError(null); setIndex((i) => Math.max(0, i - 1)) }} onNext={loadNext} onSetCustom={(s) => { ++reqRef.current; setLoading(false); setScrambleError(null); setHistory(scramble ? [scramble, s] : [s]); setIndex(scramble ? 1 : 0) }} /></div>,
        timer: <div className="flex min-h-full min-w-0 flex-1 flex-col [container-type:inline-size]">
          {mode === 'timer' && <div className="no-select flex flex-1 cursor-pointer flex-col items-center justify-center gap-4 px-4 py-4" onTouchStart={(e) => { if (modalOpen || !scrambleReady) return; e.preventDefault(); timer.press() }} onTouchEnd={(e) => { if (modalOpen) return; e.preventDefault(); timer.release() }} onTouchCancel={(e) => { e.preventDefault(); timer.cancel() }}>
            <TimerDisplay containerSized phase={timer.phase} elapsed={timer.elapsed} inspectionLeft={timer.inspectionLeft} inspectionState={timer.inspectionState} precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={displaySolve ? { time: displaySolve.time, penalty: displaySolve.penalty } : null} inInspection={timer.inInspection} zeroOutAfterSolve={settings.zeroOutAfterSolve} timerSize={settings.timerSize} />
            {lastSolve && !active && <div className="timer-last-penalties" role="group" aria-label="Latest solve penalty" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} onTouchCancel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}>
              {(['+2', 'DNF'] as const).map((penalty) => <button key={penalty} type="button" className={penalty === '+2' ? 'penalty-plus-two' : 'penalty-dnf'} aria-pressed={lastSolve.penalty === penalty} onClick={() => setPenalty(lastSolve.id, lastSolve.penalty === penalty ? 'none' : penalty)}>{penalty}</button>)}
            </div>}
          </div>}
          {mode === 'typing' && <TypingInput disabled={!session || modalOpen || !scrambleReady || saving || !!unsaved} precision={settings.precision} requireDecimal={settings.manualEntryRequireDecimal} timerSize={settings.timerSize} onSubmit={(t, p) => saveSolve(t, p)} />}
          {hardwareMode && <div className={`hardware-timer timer-mode-content${mode === 'smarttimer' ? ' smart-timer' : ''}`}>
            <div className={mode === 'smarttimer' ? 'smart-time-panel' : 'w-full'}><TimerDisplay containerSized phase={hardware.phase} elapsed={hardware.elapsed}
              inspectionLeft={hardware.inspectionLeft} inspectionState={hardware.inspectionState}
              inInspection={hardware.inInspection} precision={settings.precision} runningDisplay={settings.runningDisplay}
              lastResult={displaySolve ?? null} zeroOutAfterSolve={settings.zeroOutAfterSolve} timerSize={settings.timerSize} /></div>
            <div inert={active} className={mode === 'smarttimer' ? 'smart-device-slot' : active ? 'invisible' : ''}>
              <HardwareTimerControls mode={mode as 'stackmat' | 'smarttimer'} status={hardware.status} phase={hardware.phase}
                locked={active || modalOpen || saving || !!unsaved || !scrambleReady}
                notice={hardware.notice} error={hardware.error} inspection={inspectionEnabled}
                onInspection={hardware.startInspection} onConnect={hardware.connect} onDisconnect={hardware.disconnect} />
            </div>
          </div>}
          {mode === 'smartcube' && <div className="smart-timer timer-mode-content">
            <div className="smart-time-panel">
              <TimerDisplay containerSized phase={smart.phase === 'running' ? 'running' : smart.phase === 'ready' ? 'ready' : 'idle'} elapsed={smart.elapsed} inspectionLeft={0} inspectionState="none" precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={displaySolve ?? null} inInspection={false} zeroOutAfterSolve={settings.zeroOutAfterSolve} timerSize={settings.timerSize} />
              {(!smartCompatible || smart.notice) && <p className="timer-mode-hint" role="status">
                {!smartCompatible ? 'Select a 3x3 session to use your smart cube.'
                  : smart.notice}
              </p>}
              {smart.phase === 'done' && <p className="timer-mode-hint">{smart.moveCount} moves · {smart.elapsed > 0 ? (smart.moveCount / (smart.elapsed / 1000)).toFixed(2) : '0.00'} TPS</p>}
              {smart.connected && smartCompatible && smart.phase === 'scrambling' && smart.targetReady && <>
                <div className="smart-scramble-progress" aria-label="Smart scramble progress">
                  {smart.scrambleMoves.map((move, i) => <span key={i} className={i < smart.progress ? 'is-complete' : i === smart.progress ? smart.partial ? 'is-partial' : 'is-next' : ''}>{move} </span>)}
                </div>
                {smart.correction && <p className="timer-mode-error">Undo: <span className="font-mono">{smart.correction}</span></p>}
                <button className="timer-mode-button" disabled={modalOpen || saving || !!unsaved} onClick={smart.forceReady}>Skip scramble check</button>
              </>}
              {smart.targetError && smartCompatible && <p className="timer-mode-error" role="alert">{smart.targetError}</p>}
            </div>
            <div className="smart-device-slot" inert={active}>
              <SmartCubeConnect compact confirmSolved locked={active || modalOpen || saving || !!unsaved} />
            </div>
          </div>}
          {saving && <p className="timer-mode-hint" role="status">Saving solve...</p>}
          {unsaved && <div className="timer-save-error" role="alert">
            <p>Could not save this solve. Keep this page open and retry.</p>
            <button className="btn-primary" disabled={saving} onClick={() => { void persistSolve(unsaved).catch(() => {}) }}>Retry save</button>
          </div>}

        </div>,
        preview: <div className="module-preview-widget flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">{settings.scramblePreview === 'off' ? <p className="text-center text-sm text-slate-500">Scramble preview is off. Enable 2D or 3D preview in Settings.</p> : scramble ? <ScramblePreview event={event} scramble={scramble} mode={settings.scramblePreview} /> : <p className="text-sm text-slate-500">Waiting for a scramble…</p>}</div>,
        history: <div className="flex min-h-0 flex-1 flex-col p-2"><SolveList solves={solves} times={times} precision={settings.precision} event={event} /></div>,
        stats: <StatsPanel solves={solves} times={times} averages={settings.averages} precision={settings.precision} />,
      }} />
    </div>
  )
}
