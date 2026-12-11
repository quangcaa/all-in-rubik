import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { db, uid } from '../../db/db'
import { useSettings, type TimerInput } from '../../store/settings'
import { useFocusMode } from '../../components/layout/focusMode'
import { useModalCount } from '@rubik/shared/components/Modal'
import { confirmDialog } from '@rubik/shared/components/dialogs'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'
import { formatSolve } from '@rubik/shared/lib/format'
import { TypingInput } from './typing-input'
import type { Penalty, Solve } from '@rubik/shared/lib/types'
import { useCurrentSession } from './useCurrentSession'
import { useTimer } from './useTimer'
import { nextScramble } from './scramble'
import { ScrambleBar } from './ScrambleBar'
import { ScramblePreview } from './ScramblePreview'
import { TimerDisplay } from './TimerDisplay'
import { SolveList, setPenalty } from './SolveList'
import { SessionSelector } from './SessionSelector'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { SmartCubeConnect } from '../bluetooth/SmartCubeConnect'
import { useSmartTimer } from '../bluetooth/useSmartTimer'
import { TimerWorkspace } from './TimerWorkspace'
import { INPUT_METHODS } from './input-methods'
import { useHardwareTimer } from './use-hardware-timer'
import { HardwareTimerControls } from './hardware-timer-controls'
import { TimerActionsMenu } from './TimerActionsMenu'
import { TimerToolsMenu } from './TimerToolsMenu'
import { supportsStepScrambles } from './timer-tool-scrambles'
import { useMetronome } from './use-metronome'
import { Button } from '@rubik/shared/components/ui/button'
import { FullscreenIcon, TimerIcon } from '@rubik/shared/components/layout/icons'

import { inspectionAlert } from './inspection-audio'

type SolveContext = { sessionId: string; event: EventId; scramble: string }
type PendingSolve = { solve: Solve; event: EventId }

class TimerSessionError extends Error {
  readonly reason: 'deleted' | 'event-changed'

  constructor(reason: TimerSessionError['reason']) {
    super(reason)
    this.reason = reason
  }
}

export default function TimerPage() {
  // Chỉ subscribe các field trang dùng, tránh render lại khi field khác đổi
  const settings = useSettings(useShallow((s) => ({
    timerInput: s.timerInput, inspection: s.inspection, inspectionDuration: s.inspectionDuration, stopKey: s.stopKey,
    escapeAction: s.escapeAction, holdTime: s.holdTime, inspectionAlerts: s.inspectionAlerts, confirmBeforeDelete: s.confirmBeforeDelete,
    scrambleFontSize: s.scrambleFontSize, precision: s.precision, runningDisplay: s.runningDisplay, zeroOutAfterSolve: s.zeroOutAfterSolve,
    timerSize: s.timerSize, scramblePreview: s.scramblePreview, manualEntryRequireDecimal: s.manualEntryRequireDecimal, set: s.set,
  })))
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
  const [historyEvent, setHistoryEvent] = useState(event)
  const scramble = historyEvent === event && index >= 0 ? history[index] : null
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
    setHistoryEvent(event)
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
  const currentContext = session && scramble && scrambleReady ? { sessionId: session.id, event, scramble } : null
  const currentContextRef = useRef(currentContext)
  currentContextRef.current = currentContext
  const loadNextRef = useRef(loadNext)
  loadNextRef.current = loadNext

  const [saving, setSaving] = useState(false)
  const [unsaved, setUnsaved] = useState<PendingSolve | null>(null)
  const [sessionError, setSessionError] = useState<TimerSessionError['reason'] | null>(null)
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])
  const saveBusyRef = useRef(false)
  const persistSolve = useCallback(async (pending: PendingSolve) => {
    if (saveBusyRef.current) return
    const { solve, event: expectedEvent } = pending
    saveBusyRef.current = true
    setSaving(true)
    setSessionError(null)
    try {
      // Reusing this ID makes retry safe even after an ambiguous storage error.
      await db.transaction('rw', db.sessions, db.solves, async () => {
        const target = await db.sessions.get(solve.sessionId)
        if (!target) throw new TimerSessionError('deleted')
        if (target.event !== expectedEvent) throw new TimerSessionError('event-changed')
        await db.solves.put(solve)
      })
      setUnsaved(null)
      const current = currentContextRef.current
      if (current?.sessionId === solve.sessionId && current.event === expectedEvent && current.scramble === solve.scramble
        && useSettings.getState().currentSessionId === solve.sessionId) {
        currentContextRef.current = null
        loadNextRef.current()
      }
    } catch (error) {
      setUnsaved(pending)
      if (error instanceof TimerSessionError) setSessionError(error.reason)
    } finally {
      saveBusyRef.current = false
      setSaving(false)
    }
  }, [])

  const attempts = useRef<Partial<Record<TimerInput, SolveContext>>>({})
  const startAttempt = (input: TimerInput) => {
    const current = currentContextRef.current
    if (!current || saveBusyRef.current || unsaved) return false
    attempts.current[input] = current
    return true
  }
  const cancelAttempt = (input: TimerInput) => { delete attempts.current[input] }
  const finishAttempt = async (input: TimerInput, time: number, penalty: Penalty, extra?: Pick<Solve, 'moves' | 'moveTimes'>) => {
    const context = attempts.current[input]
    if (!context) {
      if (input === 'typing') throw new Error('Wait for the scramble')
      return
    }
    cancelAttempt(input)
    await persistSolve({ event: context.event, solve: {
      ...extra, id: uid(), sessionId: context.sessionId, time, penalty,
      scramble: context.scramble, createdAt: Date.now(),
    } })
  }

  const mode = settings.timerInput
  useEffect(() => () => { delete attempts.current[mode] }, [mode])
  const attempt = attempts.current[mode]
  const attemptEvent = attempt?.event ?? event
  const allowsInspection = (event: EventId) => !['333bf', '444bf', '555bf', '333mbf', '333fm'].includes(event)
  const inspectionEnabled = settings.inspection && allowsInspection(attemptEvent)
  const inputReady = (!!attempt || !!currentContext) && !modalOpen && !saving && !unsaved
  const timer = useTimer({
    inspection: inspectionEnabled,
    inspectionDuration: settings.inspectionDuration,
    stopKey: settings.stopKey,
    escapeAction: settings.escapeAction,
    holdTime: settings.holdTime,
    enabled: mode === 'timer' && inputReady,
    onAttemptStart: () => startAttempt('timer'),
    onAttemptCancel: () => cancelAttempt('timer'),
    onFinish: (t, p) => { void finishAttempt('timer', t, p) },
    onInspectionAlert: settings.inspectionAlerts ? inspectionAlert : undefined,
  })
  const timerTouch = useRef<{ id: number; x: number; y: number } | null>(null)
  const cancelTimerTouch = () => {
    if (!timerTouch.current) return
    timerTouch.current = null
    timer.cancelPress()
  }
  const touchMoved = (touch: { clientX: number; clientY: number }, start: NonNullable<typeof timerTouch.current>) =>
    Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10
  const onTimerTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) {
      cancelTimerTouch()
      return
    }
    if (!inputReady) return
    const touch = e.touches[0]
    timerTouch.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY }
    timer.press()
  }
  const onTimerTouchMove = (e: TouchEvent) => {
    const start = timerTouch.current
    if (!start) return
    const touch = e.touches[0]
    if (e.touches.length !== 1 || touch.identifier !== start.id || touchMoved(touch, start)) cancelTimerTouch()
  }
  const onTimerTouchEnd = (e: TouchEvent) => {
    const start = timerTouch.current
    if (!start) return
    const touch = Array.from(e.changedTouches).find((touch) => touch.identifier === start.id)
    if (!touch) return
    if (touchMoved(touch, start)) cancelTimerTouch()
    else {
      timerTouch.current = null
      if (!modalOpen) timer.release()
    }
  }
  const smartCompatible = eventInfo(attemptEvent).puzzle === '3x3x3' && attemptEvent !== '333fm' && attemptEvent !== '333mbf'
  const smart = useSmartTimer({
    scramble: mode === 'smartcube' && attempt ? attempt.scramble : scramble,
    enabled: mode === 'smartcube' && smartCompatible && inputReady,
    onAttemptStart: () => startAttempt('smartcube'),
    onAttemptCancel: () => cancelAttempt('smartcube'),
    onFinish: (r) => { void finishAttempt('smartcube', r.time, 'none', { moves: r.moves, moveTimes: r.moveTimes }) },
  })
  const hardwareMode = mode === 'stackmat' || mode === 'smarttimer'
  const inspectionIndicatorVisible = inspectionEnabled && (mode === 'timer' || hardwareMode)
  const hardware = useHardwareTimer({
    mode, inspection: settings.inspection && allowsInspection(event), inspectionDuration: settings.inspectionDuration,
    enabled: hardwareMode && inputReady,
    onAttemptStart: () => startAttempt(mode),
    onAttemptCancel: () => cancelAttempt(mode),
    onFinish: (time, penalty) => finishAttempt(mode, time, penalty),
    onInspectionAlert: settings.inspectionAlerts ? inspectionAlert : undefined,
  })
  const active = mode === 'timer' ? timer.phase !== 'idle' && timer.phase !== 'stopped'
    : hardwareMode ? hardware.phase !== 'idle' && hardware.phase !== 'stopped'
    : mode === 'smartcube' && smart.phase === 'running'
  const metronome = useMetronome()
  const phaseAllowsTools = () => {
    if (mode === 'smartcube') return smart.getPhase() !== 'running'
    const phase = hardwareMode ? hardware.getPhase() : mode === 'timer' ? timer.getPhase() : 'idle'
    return phase === 'idle' || phase === 'stopped'
  }
  const canOpenTools = () => phaseAllowsTools() && !saveBusyRef.current && !unsaved && useModalCount.getState().count === 0
  const applyStepScramble = (sourceEvent: typeof event, sourceSessionId: string, value: string) => {
    if (!phaseAllowsTools() || saveBusyRef.current || unsaved || sourceEvent !== event || !supportsStepScrambles(event)
      || sourceSessionId !== session?.id || sourceSessionId !== useSettings.getState().currentSessionId) return false
    ++reqRef.current
    setLoading(false)
    setScrambleError(null)
    setHistory(scramble ? [scramble, value] : [value])
    setIndex(scramble ? 1 : 0)
    return true
  }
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
  const displaySolve = unsaved?.solve ?? displayedResultRef.current.solve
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

  const { scrambleFontSize, precision, scramblePreview } = settings
  const scrambleWidget = useMemo(() => <div className="p-4"><ScrambleBar focused={manualFocus} scramble={scramble} loading={loading} error={scrambleError} manual={event === 'other'} fontSize={scrambleFontSize} canPrev={index > 0} onPrev={() => { ++reqRef.current; setLoading(false); setScrambleError(null); setIndex((i) => Math.max(0, i - 1)) }} onNext={loadNext} onSetCustom={(s) => { ++reqRef.current; setLoading(false); setScrambleError(null); setHistory(scramble ? [scramble, s] : [s]); setIndex(scramble ? 1 : 0) }} /></div>,
    [manualFocus, scramble, loading, scrambleError, event, scrambleFontSize, index, loadNext])
  const previewWidget = useMemo(() => <div className="module-preview-widget flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">{scramblePreview === 'off' ? <p className="text-center text-sm text-slate-500">Scramble preview is off. Enable 2D or 3D preview in Settings.</p> : scramble ? <ScramblePreview event={event} scramble={scramble} mode={scramblePreview} /> : <p className="text-sm text-slate-500">Waiting for a scramble…</p>}</div>,
    [scramblePreview, scramble, event])
  const historyWidget = useMemo(() => <div className="flex min-h-0 flex-1 flex-col p-2"><SolveList solves={solves} times={times} precision={precision} event={event} /></div>, [solves, times, precision, event])
  const panelsLocked = active || modalOpen || saving || !!unsaved
  const smartConnect = useMemo(() => <SmartCubeConnect compact confirmSolved locked={panelsLocked} />, [panelsLocked])

  return (
    <div className={`timer-page min-h-full min-w-0${manualFocus ? ' timer-page-focus' : ''}`}>
      {manualFocus && <button type="button" className="timer-focus-exit icon-action" aria-label="Exit focus mode" title="Exit focus mode" onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} onClick={() => setManualFocus(false)}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m6 6 12 12M6 18 18 6" /></svg></button>}
      <header hidden={manualFocus} inert={active || manualFocus || saving || !!unsaved} className={`timer-page-header timer-controls ${active ? 'invisible' : ''}`}>
        <div className="timer-session-controls"><SessionSelector sessions={sessions} session={session} onSelect={setCurrent} /></div>
        <div className="timer-input-controls">
          <NavbarDropdown label="Timer input method" value={mode} onChange={(value) => settings.set('timerInput', value as TimerInput)}
            options={INPUT_METHODS.map(({ value, label }) => ({ value, label, disabled: value === 'smartcube' && !smartCompatible }))} />
          <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-[var(--timer-border)] transition-colors [&>button]:!rounded-none [&>button[aria-haspopup]]:!border-0 [&>button]:!ring-0 [&>button]:!shadow-none">
            <button type="button" data-visible={fullscreen} disabled={!fullscreen} tabIndex={fullscreen ? 0 : -1} aria-hidden={!fullscreen} aria-label="Exit full screen" className="timer-inspection-indicator" onClick={() => { void exitFullscreen() }} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}><FullscreenIcon /></button>
            <button type="button" data-visible={inspectionIndicatorVisible} disabled={!inspectionIndicatorVisible} tabIndex={inspectionIndicatorVisible ? 0 : -1} aria-hidden={!inspectionIndicatorVisible} aria-label="Disable inspection" className="timer-inspection-indicator" onClick={() => settings.set('inspection', false)} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}><TimerIcon /></button>
            <TimerActionsMenu />
          </div>
          <TimerToolsMenu event={event} sessionId={session?.id} disabled={active || manualFocus || saving || !!unsaved} canOpen={canOpenTools} onApply={applyStepScramble} metronome={metronome} />
          {fullscreenError && <span role="status" className="timer-actions-error">{fullscreenError}</span>}
        </div>
      </header>
      <TimerWorkspace active={active} focused={manualFocus && !unsaved} busy={saving || !!unsaved} solves={solves} times={times} event={event} widgets={{
        scramble: scrambleWidget,
        timer: <div className="flex min-h-full min-w-0 flex-1 flex-col [container-type:inline-size]">
          {mode === 'timer' && <div className="no-select flex flex-1 cursor-pointer flex-col items-center justify-center gap-4 px-4 py-4" onTouchStart={onTimerTouchStart} onTouchMove={onTimerTouchMove} onTouchEnd={onTimerTouchEnd} onTouchCancel={cancelTimerTouch}>
            <TimerDisplay containerSized phase={timer.phase} elapsed={timer.elapsed} clock={timer.clock} inspectionLeft={timer.inspectionLeft} inspectionState={timer.inspectionState} precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={displaySolve ? { time: displaySolve.time, penalty: displaySolve.penalty } : null} inInspection={timer.inInspection} zeroOutAfterSolve={settings.zeroOutAfterSolve} timerSize={settings.timerSize} />
            {lastSolve && !active && <div className="timer-last-penalties" role="group" aria-label="Latest solve penalty" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} onTouchCancel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}>
              {(['+2', 'DNF'] as const).map((penalty) => <button key={penalty} type="button" className={penalty === '+2' ? 'penalty-plus-two' : 'penalty-dnf'} aria-pressed={lastSolve.penalty === penalty} onClick={() => setPenalty(lastSolve.id, lastSolve.penalty === penalty ? 'none' : penalty)}>{penalty}</button>)}
            </div>}
          </div>}
          {mode === 'typing' && <TypingInput disabled={!inputReady} precision={settings.precision} requireDecimal={settings.manualEntryRequireDecimal} timerSize={settings.timerSize}
            onDraftChange={(hasDraft) => {
              if (!hasDraft) cancelAttempt('typing')
              else if (!attempts.current.typing) startAttempt('typing')
            }}
            onSubmit={(t, p) => finishAttempt('typing', t, p)} />}
          {hardwareMode && <div className={`hardware-timer timer-mode-content${mode === 'smarttimer' ? ' smart-timer' : ''}`}>
            <div className={mode === 'smarttimer' ? 'smart-time-panel' : 'w-full'}><TimerDisplay containerSized phase={hardware.phase} elapsed={hardware.elapsed} clock={hardware.clock}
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
              <TimerDisplay containerSized phase={smart.phase === 'running' ? 'running' : smart.phase === 'ready' ? 'ready' : 'idle'} elapsed={smart.elapsed} clock={smart.clock} inspectionLeft={0} inspectionState="none" precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={displaySolve ?? null} inInspection={false} zeroOutAfterSolve={settings.zeroOutAfterSolve} timerSize={settings.timerSize} />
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
              {smartConnect}
            </div>
          </div>}
          {saving && <p className="timer-mode-hint" role="status">Saving solve...</p>}
          {unsaved && <div className="timer-save-error" role="alert">
            <p>{sessionError === 'deleted' ? 'The solve could not be saved because its session was deleted.'
              : sessionError === 'event-changed' ? 'The session event changed. Restore its original event in another tab, then retry.'
              : 'Could not save this solve. Keep this page open and retry.'}</p>
            <p>{eventInfo(unsaved.event).name} · {formatSolve(unsaved.solve, precision)}</p>
            <p>{unsaved.solve.scramble}</p>
            {sessionError !== 'deleted' && <button type="button" className="btn-primary" disabled={saving} onClick={() => { void persistSolve(unsaved) }}>Retry save</button>}
            <button type="button" className="btn-primary" disabled={saving} onClick={() => { setUnsaved(null); setSessionError(null) }}>Discard unsaved solve</button>
          </div>}
          {(metronome.starting || metronome.playingBpm !== null) && <Button type="button" variant="outline" size="sm" className="mb-2 self-center" onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} onClick={metronome.stop}>
            Stop metronome{metronome.playingBpm !== null ? ` (${metronome.playingBpm} BPM)` : ''}
          </Button>}

        </div>,
        preview: previewWidget,
        history: historyWidget,
      }} />
    </div>
  )
}
