import { useCallback, useEffect, useRef, useState } from 'react'
import { Alg, Move } from 'cubing/alg'
import { isPatternSolved, onSmartMove, scrambledPattern, currentPattern, useSmartCube } from './smartCube'
import { SmartTimerState } from './smart-timer-state'
import { ClockSource } from '../timer/clock'
import type { SmartPhase, SmartResult } from './smart-timer-state'
export type { SmartPhase, SmartResult } from './smart-timer-state'

export function useSmartTimer(opts: {
  scramble: string | null; enabled: boolean; onFinish: (r: SmartResult) => void
  onAttemptStart?: () => boolean; onAttemptCancel?: () => void
}) {
  const { status, version } = useSmartCube()
  const engine = useRef(new SmartTimerState())
  const [snapshot, setSnapshot] = useState({ phase: 'scrambling' as SmartPhase, elapsed: 0, moveCount: 0, progress: 0, partial: false, correction: '' })
  const [scrambleMoves, setScrambleMoves] = useState<string[]>([])
  const [targetError, setTargetError] = useState('')
  const [notice, setNotice] = useState('')
  const [preparedScramble, setPreparedScramble] = useState<string | null>(null)
  const scramble = opts.scramble
  const targetReady = scramble !== null && scramble === preparedScramble
  // Thời gian đang chạy đi qua clock để trang không render lại mỗi frame
  const clockRef = useRef<ClockSource>(null)
  clockRef.current ??= new ClockSource()
  const clock = clockRef.current
  const optsRef = useRef(opts)
  optsRef.current = opts
  const publish = useCallback(() => {
    const state = engine.current
    setSnapshot({ phase: state.phase, elapsed: state.elapsed, moveCount: state.moves.length, progress: state.progress, partial: state.partial, correction: state.correction })
  }, [])
  const cancel = useCallback(() => {
    if (engine.current.phase === 'running') optsRef.current.onAttemptCancel?.()
    engine.current.reset()
    setNotice('Solve cancelled. Solve the cube, then follow the scramble again.')
    publish()
  }, [publish])

  useEffect(() => {
    let cancelled = false
    engine.current.reset([], [])
    setTargetError('')
    setPreparedScramble(null)
    setNotice('')
    publish()
    if (scramble) {
      void (async () => {
        try {
          const solved = await scrambledPattern('')
          const prefixes = [solved]
          const partials = []
          const moves: string[] = []
          for (const move of new Alg(scramble).expand().childAlgNodes()) {
            if (!(move instanceof Move)) continue
            const previous = prefixes[prefixes.length - 1]
            partials.push(Math.abs(move.amount) === 2
              ? [previous.applyMove(new Move(move.family, 1)), previous.applyMove(new Move(move.family, -1))] : [])
            moves.push(move.toString())
            prefixes.push(prefixes[prefixes.length - 1].applyAlg(move.toString()))
          }
          if (cancelled) return
          if (!moves.length) throw new Error('No scramble moves')
          engine.current.reset(prefixes, partials)
          setScrambleMoves(moves)
          setPreparedScramble(scramble)
          publish()
        } catch {
          if (!cancelled) setTargetError('This scramble cannot be used with a 3x3 smart cube. Edit it or generate another.')
        }
      })()
    }
    return () => { cancelled = true }
  }, [scramble, publish])

  useEffect(() => {
    if (!opts.enabled || status !== 'connected' || !targetReady) return
    const state = engine.current
    let frame: number | null = null
    const tick = () => {
      if (engine.current.phase !== 'running') return
      clock.set(Math.max(engine.current.elapsed, performance.now() - engine.current.startedAt, 0))
      frame = requestAnimationFrame(tick)
    }
    const off = onSmartMove((move, pattern) => {
      const opts = optsRef.current
      if (!opts.enabled || opts.scramble !== scramble || useSmartCube.getState().status !== 'connected') return
      const starting = engine.current.phase === 'ready' && Number.isFinite(move.timestamp)
      if (starting && opts.onAttemptStart?.() === false) return
      const result = engine.current.move(move, pattern, isPatternSolved(pattern))
      setNotice('')
      publish()
      if (result) {
        if (frame !== null) cancelAnimationFrame(frame)
        opts.onFinish(result)
      } else if (starting) {
        clock.set(0)
        frame = requestAnimationFrame(tick)
      }
    })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      off()
      window.removeEventListener('keydown', onKey)
      if (frame !== null) cancelAnimationFrame(frame)
      if (state.phase === 'running' || state.phase === 'ready') cancel()
    }
  }, [opts.enabled, status, targetReady, scramble, cancel, publish, clock])

  useEffect(() => {
    if (opts.enabled && status === 'connected' && targetReady) {
      engine.current.check(currentPattern())
      publish()
    }
  }, [version, opts.enabled, status, targetReady, publish])

  const forceReady = () => {
    if (!opts.enabled || status !== 'connected' || !targetReady || targetError) return
    engine.current.arm()
    setNotice('')
    publish()
  }
  return { ...snapshot, getPhase: () => engine.current.phase, clock, scrambleMoves, forceReady, cancel, connected: status === 'connected', targetError, targetReady, notice }
}
