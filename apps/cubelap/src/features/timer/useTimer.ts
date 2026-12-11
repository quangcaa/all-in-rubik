import { useCallback, useEffect, useRef, useState } from 'react'
import type { Penalty } from '@rubik/shared/lib/types'
import { ClockSource } from './clock'

/**
 * State machine của timer, giống csTimer:
 *   idle ──(nhấn giữ)──▶ holding ──(đủ holdTime)──▶ ready ──(thả)──▶ running
 *   Nếu bật inspection: idle ──(nhấn+thả)──▶ inspecting ──(nhấn giữ)──▶ holding … ▶ running
 *   running ──(nhấn phím bất kỳ)──▶ stopped ──(thả)──▶ idle
 */
export type TimerPhase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running' | 'stopped'

export interface TimerOptions {
  inspection: boolean
  inspectionDuration?: number
  stopKey?: 'any' | 'space'
  escapeAction?: 'cancel' | 'ignore'
  holdTime: number
  /** Cho phép bắt phím/chạm (tắt khi đang mở modal, đang gõ input…) */
  enabled: boolean
  onFinish: (time: number, penalty: Penalty) => void
  onAttemptStart?: () => boolean
  onAttemptCancel?: () => void
  onInspectionAlert?: (second: 8 | 12) => void
}

const INSPECTION_MS = 15000
/** Quá 15s → +2, quá 17s → DNF (luật WCA A3c) */
const GRACE_MS = 2000

export function useTimer(opts: TimerOptions) {
  const [phase, setPhase] = useState<TimerPhase>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [inspectionLeft, setInspectionLeft] = useState(INSPECTION_MS)

  const phaseRef = useRef<TimerPhase>('idle')
  const startRef = useRef(0)
  const inspectStartRef = useRef(0)
  const holdTimerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const alertsRef = useRef<Set<number>>(new Set())
  /** Penalty tính tại thời điểm kết thúc inspection, áp dụng khi dừng timer */
  const pendingPenaltyRef = useRef<Penalty>('none')
  const optsRef = useRef(opts)
  optsRef.current = opts

  const go = useCallback((p: TimerPhase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  const stopRaf = () => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }

  // Chỉ TimerDisplay subscribe clock, nên trang chứa timer không render lại mỗi frame
  const clockRef = useRef<ClockSource>(null)
  clockRef.current ??= new ClockSource()
  const clock = clockRef.current
  const inspectionSecondRef = useRef<string | null>(null)

  const tickRunning = useCallback(() => {
    clock.set(performance.now() - startRef.current)
    rafRef.current = requestAnimationFrame(tickRunning)
  }, [clock])

  const tickInspection = useCallback(() => {
    const used = performance.now() - inspectStartRef.current
    const left = (optsRef.current.inspectionDuration ?? 15) * 1000 - used
    // Hiển thị và penalty chỉ đổi khi qua mốc giây, nên chỉ set state lúc đó
    const second = `${Math.ceil(left / 1000)}${left < -GRACE_MS ? 'D' : left < 0 ? 'P' : ''}`
    if (second !== inspectionSecondRef.current) {
      inspectionSecondRef.current = second
      setInspectionLeft(left)
    }
    for (const s of [8, 12] as const) {
      if (used >= s * 1000 && !alertsRef.current.has(s)) {
        alertsRef.current.add(s)
        optsRef.current.onInspectionAlert?.(s)
      }
    }
    rafRef.current = requestAnimationFrame(tickInspection)
  }, [])

  const inspectionPenalty = (): Penalty => {
    if (!optsRef.current.inspection || !inspectStartRef.current) return 'none'
    const used = performance.now() - inspectStartRef.current
    const limit = (optsRef.current.inspectionDuration ?? 15) * 1000
    if (used > limit + GRACE_MS) return 'DNF'
    if (used > limit) return '+2'
    return 'none'
  }

  const startRunning = useCallback(() => {
    stopRaf()
    const penalty = inspectionPenalty()
    if (penalty === 'DNF') {
      // Quá thời lượng inspection và 2 giây gia hạn: ghi DNF ngay.
      inspectStartRef.current = 0
      go('stopped')
      setElapsed(0)
      optsRef.current.onFinish(0, 'DNF')
      return
    }
    pendingPenaltyRef.current = penalty
    startRef.current = performance.now()
    clock.set(0)
    setElapsed(0)
    go('running')
    rafRef.current = requestAnimationFrame(tickRunning)
  }, [go, tickRunning, clock])

  const stopRunning = useCallback(() => {
    stopRaf()
    const time = Math.round(performance.now() - startRef.current)
    clock.set(time)
    setElapsed(time)
    inspectStartRef.current = 0
    go('stopped')
    optsRef.current.onFinish(time, pendingPenaltyRef.current)
  }, [go, clock])

  const startInspection = useCallback(() => {
    stopRaf()
    alertsRef.current = new Set()
    inspectStartRef.current = performance.now()
    inspectionSecondRef.current = null
    setInspectionLeft((optsRef.current.inspectionDuration ?? 15) * 1000)
    go('inspecting')
    rafRef.current = requestAnimationFrame(tickInspection)
  }, [go, tickInspection])

  const clearHold = () => {
    if (holdTimerRef.current != null) window.clearTimeout(holdTimerRef.current)
    holdTimerRef.current = null
  }

  /** Nhấn xuống (Space / chạm) */
  const press = useCallback(() => {
    if (!optsRef.current.enabled) return
    const p = phaseRef.current
    if (p === 'running') {
      stopRunning()
      return
    }
    if (p === 'idle' && optsRef.current.onAttemptStart?.() === false) return
    if (p === 'idle' && optsRef.current.inspection) {
      // Inspection bắt đầu khi thả phím, xem release()
      go('holding')
      return
    }
    if (p === 'idle' || p === 'inspecting') {
      go('holding')
      clearHold()
      holdTimerRef.current = window.setTimeout(() => {
        if (phaseRef.current === 'holding') go('ready')
      }, optsRef.current.holdTime)
    }
  }, [go, stopRunning])

  /** Thả ra */
  const release = useCallback(() => {
    if (!optsRef.current.enabled) return
    const p = phaseRef.current
    clearHold()
    if (p === 'stopped') {
      go('idle')
      return
    }
    if (p === 'ready') {
      startRunning()
      return
    }
    if (p === 'holding') {
      if (inspectStartRef.current) {
        // Đang inspection mà thả sớm: quay lại inspection, đồng hồ vẫn chạy
        go('inspecting')
      } else if (optsRef.current.inspection) {
        startInspection()
      } else {
        optsRef.current.onAttemptCancel?.()
        go('idle')
      }
    }
  }, [go, startRunning, startInspection])

  /** Huỷ lần giải đang làm (Esc) */
  const cancel = useCallback(() => {
    stopRaf()
    clearHold()
    inspectStartRef.current = 0
    clock.set(0)
    setElapsed(0)
    optsRef.current.onAttemptCancel?.()
    go('idle')
  }, [go, clock])

  const cancelPress = () => {
    const p = phaseRef.current
    if (p === 'stopped') release()
    if (p !== 'holding' && p !== 'ready') return
    if (inspectStartRef.current) {
      clearHold()
      go('inspecting')
    } else cancel()
  }

  useEffect(() => {
    if (opts.enabled) return cancel
  }, [opts.enabled, cancel])

  useEffect(() => {
    const blur = () => {
      if (phaseRef.current === 'holding' || phaseRef.current === 'ready') cancel()
    }
    window.addEventListener('blur', blur)
    return () => window.removeEventListener('blur', blur)
  }, [cancel])

  // Bắt phím toàn cục
  useEffect(() => {
    if (!opts.enabled) return
    const isTyping = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
    }
    const isButtonSpace = (e: KeyboardEvent) => e.code === 'Space' && e.target instanceof Element && !!e.target.closest('button')
    let spacePressed = false
    const down = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'running' && isButtonSpace(e)) return
      if (isTyping(e) || e.repeat && phaseRef.current !== 'running') {
        if (e.code === 'Space' && !isTyping(e)) e.preventDefault()
        return
      }
      if (e.code === 'Escape') {
        if (optsRef.current.escapeAction !== 'ignore') cancel()
        return
      }
      if (phaseRef.current === 'running') {
        if (optsRef.current.stopKey === 'space' && e.code !== 'Space') return
        // Phím bất kỳ dừng timer (trừ phím bổ trợ đứng một mình)
        if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
        e.preventDefault()
        press()
        return
      }
      if (e.code === 'Space' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault()
        spacePressed = true
        press()
      }
    }
    const up = (e: KeyboardEvent) => {
      const wasPressed = spacePressed
      if (e.code === 'Space') spacePressed = false
      if (isTyping(e)) return
      const p = phaseRef.current
      if (isButtonSpace(e) && p !== 'stopped' && !(wasPressed && (p === 'holding' || p === 'ready'))) return
      if (e.code === 'Space' || p === 'stopped') {
        e.preventDefault()
        release()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [opts.enabled, press, release, cancel])

  useEffect(() => () => {
    stopRaf()
    clearHold()
  }, [])

  /** Penalty sẽ áp dụng nếu bắt đầu ngay lúc này (để hiển thị "+2" trong inspection) */
  const inspectionState: Penalty = inspectionLeft < -2000 ? 'DNF' : inspectionLeft < 0 ? '+2' : 'none'

  // Đọc ref lúc render là an toàn ở đây: mọi thay đổi inspectStartRef đều đi kèm đổi phase
  const inInspection = phase === 'inspecting' || ((phase === 'holding' || phase === 'ready') && inspectStartRef.current !== 0)

  return { phase, elapsed, clock, inspectionLeft, inspectionState, inInspection, press, release, cancel, cancelPress, getPhase: () => phaseRef.current }
}
