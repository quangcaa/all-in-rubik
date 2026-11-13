import { useEffect, useRef, useState } from 'react'
import { isPatternSolved, onSmartMove, scrambledPattern, currentPattern, useSmartCube } from './smartCube'
import type { KPattern } from 'cubing/kpuzzle'

/**
 * Timer cho smart cube:
 *   scrambling: người dùng xáo theo scramble → khi trạng thái khớp chuyển sang 'ready'
 *   ready: nước đi đầu tiên bắt đầu tính giờ
 *   running: dừng khi cube về trạng thái giải xong
 */
export type SmartPhase = 'scrambling' | 'ready' | 'running' | 'done'

export interface SmartResult {
  time: number
  moves: string
  moveTimes: number[]
}

export function useSmartTimer(opts: { scramble: string | null; enabled: boolean; onFinish: (r: SmartResult) => void }) {
  const status = useSmartCube((s) => s.status)
  const [phase, setPhase] = useState<SmartPhase>('scrambling')
  const [elapsed, setElapsed] = useState(0)
  const [moveCount, setMoveCount] = useState(0)
  const phaseRef = useRef<SmartPhase>('scrambling')
  const targetRef = useRef<KPattern | null>(null)
  const startRef = useRef(0)
  const movesRef = useRef<string[]>([])
  const timesRef = useRef<number[]>([])
  const rafRef = useRef<number | null>(null)
  const finishRef = useRef(opts.onFinish)
  finishRef.current = opts.onFinish

  const go = (p: SmartPhase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const checkTarget = () => {
    const cur = currentPattern()
    if (phaseRef.current === 'scrambling' && cur && targetRef.current && cur.isIdentical(targetRef.current)) go('ready')
  }

  // Scramble mới → quay lại bước xáo
  useEffect(() => {
    let cancelled = false
    targetRef.current = null
    go('scrambling')
    setElapsed(0)
    setMoveCount(0)
    if (opts.scramble) {
      scrambledPattern(opts.scramble)
        .then((p) => {
          if (cancelled) return
          targetRef.current = p
          checkTarget()
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [opts.scramble])

  useEffect(() => {
    if (!opts.enabled || status !== 'connected') return
    const tick = () => {
      setElapsed(performance.now() - startRef.current)
      rafRef.current = requestAnimationFrame(tick)
    }
    const off = onSmartMove((m, pattern) => {
      const p = phaseRef.current
      if (p === 'scrambling') {
        checkTarget()
        return
      }
      if (p === 'ready') {
        startRef.current = m.timestamp
        movesRef.current = []
        timesRef.current = []
        go('running')
        rafRef.current = requestAnimationFrame(tick)
      }
      if (phaseRef.current === 'running') {
        movesRef.current.push(m.move)
        timesRef.current.push(Math.round(m.timestamp - startRef.current))
        setMoveCount(movesRef.current.length)
        if (isPatternSolved(pattern)) {
          if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
          const time = Math.round(m.timestamp - startRef.current)
          setElapsed(time)
          go('done')
          finishRef.current({ time, moves: movesRef.current.join(' '), moveTimes: [...timesRef.current] })
        }
      }
    })
    return () => {
      off()
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    }
  }, [opts.enabled, status])

  /** Bỏ qua kiểm tra scramble (khi người dùng tự xáo bằng tay hoặc app bị lệch) */
  const forceReady = () => {
    if (phaseRef.current === 'scrambling' || phaseRef.current === 'done') go('ready')
  }

  return { phase, elapsed, moveCount, forceReady, connected: status === 'connected' }
}
