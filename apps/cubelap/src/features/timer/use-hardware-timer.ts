import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Penalty } from '@rubik/shared/lib/types'
import type { TimerInput } from '../../store/settings'
import { connectBluetoothTimer, connectStackmat, type HardwareConnection } from './hardware-timer-connection'
import { ClockSource } from './clock'
import { initialHardwareState, transitionHardware, type HardwareTimerEvent } from './hardware-timer-state'

export function useHardwareTimer(options: {
  mode: TimerInput
  enabled: boolean
  inspection: boolean
  inspectionDuration?: number
  onFinish: (time: number, penalty: Penalty) => Promise<void>
  onAttemptStart?: () => boolean
  onAttemptCancel?: () => void
  onInspectionAlert?: (second: 8 | 12) => void
}) {
  const [state, setState] = useState(initialHardwareState)
  const stateRef = useRef(state)
  const optionsRef = useRef(options)
  const resultPending = useRef(false)
  useLayoutEffect(() => {
    optionsRef.current = options
  })
  const connectionRef = useRef<HardwareConnection | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const connectingRef = useRef(false)
  const generation = useRef(0)
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [now, setNow] = useState(0)
  const alerts = useRef(new Set<number>())
  const clockRef = useRef<ClockSource>(null)
  clockRef.current ??= new ClockSource()
  const clock = clockRef.current

  const receive = useCallback((event: HardwareTimerEvent) => {
    const opts = optionsRef.current
    if ((!opts.enabled || resultPending.current) && !['cancel', 'disconnect', 'signal-lost'].includes(event.type)) return
    const previous = stateRef.current
    const now = performance.now()
    let next = transitionHardware(previous, event, now, opts.enabled, opts.inspection, opts.inspectionDuration)
    const wasActive = previous.phase !== 'idle' && previous.phase !== 'stopped'
    const active = next.state.phase !== 'idle' && next.state.phase !== 'stopped'
    const restarted = wasActive && event.type === 'reset' && next.state !== previous
    if (restarted) opts.onAttemptCancel?.()
    if ((!wasActive || restarted) && active && opts.onAttemptStart?.() === false) {
      if (!restarted) return
      next = transitionHardware(previous, event, now, opts.enabled, false)
    }
    stateRef.current = next.state
    if (!restarted && wasActive && !active && !next.result) opts.onAttemptCancel?.()
    if (next.state !== previous) {
      setState(next.state)
      setNow(performance.now())
    }
    if (event.type === 'reset' && next.state.inspectionAt !== null && next.state !== previous) alerts.current.clear()
    if (event.type === 'disconnect') {
      const connection = connectionRef.current
      connectionRef.current = null
      void connection?.disconnect().catch(() => {})
      setStatus('disconnected')
      setNotice('Disconnected')
    } else if (event.type === 'signal-lost') setNotice('No timer signal')
    else if (event.type !== 'cancel') setNotice(next.state.armed || next.result ? '' : 'Reset timer')
    if (next.result) {
      const token = generation.current
      resultPending.current = true
      void opts.onFinish(next.result.time, next.result.penalty)
        .catch((cause: unknown) => {
          if (token === generation.current) setError(cause instanceof Error ? cause.message : 'Could not save the timer result.')
        })
        .finally(() => { resultPending.current = false })
    }
  }, [])

  const disconnect = useCallback(async () => {
    generation.current++
    abortRef.current?.abort()
    abortRef.current = null
    connectingRef.current = false
    const connection = connectionRef.current
    connectionRef.current = null
    receive({ type: 'disconnect' })
    try { await connection?.disconnect() }
    catch { setError('Could not close the connection. Reload before reconnecting.') }
  }, [receive])

  const connect = useCallback(async (deviceId = '') => {
    if (connectionRef.current || connectingRef.current) return
    connectingRef.current = true
    const token = ++generation.current
    const controller = new AbortController()
    abortRef.current = controller
    const mode = optionsRef.current.mode
    setStatus('connecting')
    setError('')
    setNotice('')
    receive({ type: 'cancel' })
    try {
      let dropped = false
      const emit = (event: HardwareTimerEvent) => {
        if (event.type === 'disconnect') dropped = true
        if (token === generation.current) receive(event)
      }
      const connection = mode === 'stackmat'
        ? await connectStackmat(deviceId, emit, controller.signal)
        : await connectBluetoothTimer(emit, controller.signal)
      if (!connection) {
        if (token === generation.current) setStatus('disconnected')
        return
      }
      if (token !== generation.current || dropped) { await connection.disconnect(); return }
      connectionRef.current = connection
      setStatus('connected')
      setNotice(mode === 'stackmat' ? 'No timer signal' : 'Reset timer')
    } catch (cause) {
      if (token !== generation.current) return
      setStatus('disconnected')
      setError(cause instanceof Error ? cause.message : 'Could not connect the timer.')
    } finally {
      if (token === generation.current) connectingRef.current = false
    }
  }, [receive])

  useEffect(() => {
    const lifecycle = generation
    return () => {
      lifecycle.current++
      abortRef.current?.abort()
      abortRef.current = null
      connectingRef.current = false
      const connection = connectionRef.current
      connectionRef.current = null
      void connection?.disconnect().catch(() => {})
      stateRef.current = initialHardwareState()
      resultPending.current = false
      setState(stateRef.current)
      setStatus('disconnected')
      setNotice('')
      setError('')
    }
  }, [options.mode])

  useEffect(() => {
    if (!options.enabled) receive({ type: 'cancel' })
  }, [options.enabled, receive])

  useEffect(() => {
    if (!options.enabled) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') receive({ type: 'cancel' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [options.enabled, receive])

  useEffect(() => {
    if (state.startedAt == null && state.inspectionAt == null) return
    let frame = 0
    let bucket = ''
    // Tránh frame đầu hiển thị thời gian của lần solve trước
    if (state.startedAt != null) clock.set(Math.max(0, performance.now() - state.startedAt))
    const tick = () => {
      const time = performance.now()
      if (state.startedAt != null) clock.set(Math.max(0, time - state.startedAt))
      else if (state.inspectionAt != null) {
        // Inspection chỉ hiển thị theo giây, nên chỉ set state khi qua mốc
        const left = (optionsRef.current.inspectionDuration ?? 15) * 1000 - (time - state.inspectionAt)
        const next = `${Math.ceil(left / 1000)}${left < -2000 ? 'D' : left < 0 ? 'P' : ''}`
        if (next !== bucket) { bucket = next; setNow(time) }
      }
      if (state.inspectionAt != null) {
        for (const second of [8, 12] as const) {
          if (time - state.inspectionAt >= second * 1000 && !alerts.current.has(second)) {
            alerts.current.add(second)
            optionsRef.current.onInspectionAlert?.(second)
          }
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [state.startedAt, state.inspectionAt, clock])

  const left = (options.inspectionDuration ?? 15) * 1000 - (state.inspectionAt == null ? 0 : now - state.inspectionAt)
  return {
    phase: state.phase, getPhase: () => stateRef.current.phase, status, notice, error, connect, disconnect, clock,
    elapsed: state.startedAt == null ? state.elapsed : Math.max(0, now - state.startedAt),
    inspectionLeft: left,
    inspectionState: (left < -2000 ? 'DNF' : left < 0 ? '+2' : 'none') as Penalty,
    inInspection: state.inspectionAt != null,
    startInspection: () => receive({ type: 'reset', inspect: true }),
  }
}
