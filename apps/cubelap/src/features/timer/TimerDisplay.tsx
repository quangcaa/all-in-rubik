import { useSyncExternalStore, type CSSProperties } from 'react'
import { formatTime } from '@rubik/shared/lib/format'
import type { Penalty } from '@rubik/shared/lib/types'
import type { TimerPhase } from './useTimer'
import type { Clock } from './clock'
import '../settings/settings.css'

const noSubscribe = () => () => {}

interface Props {
  phase: TimerPhase
  elapsed: number
  /** Nguồn thời gian trực tiếp khi đang chạy; nếu có thì dùng thay cho elapsed */
  clock?: Clock
  inspectionLeft: number
  inspectionState: Penalty
  precision: 2 | 3
  runningDisplay: 'full' | 'seconds' | 'hidden'
  lastResult?: { time: number; penalty: Penalty } | null
  inInspection: boolean
  containerSized?: boolean
  zeroOutAfterSolve?: boolean
  timerSize?: number
}

export function TimerDisplay({
  phase,
  elapsed: elapsedProp,
  clock,
  inspectionLeft,
  inspectionState,
  precision,
  runningDisplay,
  lastResult,
  inInspection,
  containerSized = false,
  zeroOutAfterSolve = false,
  timerSize = 100,
}: Props) {
  const liveClock = phase === 'running' && runningDisplay !== 'hidden' ? clock : undefined
  const getSnapshot = () => {
    const elapsed = liveClock ? liveClock.get() : elapsedProp
    return runningDisplay === 'seconds' ? Math.floor(elapsed / 1000) : elapsed
  }
  const snapshot = useSyncExternalStore(liveClock?.subscribe ?? noSubscribe, getSnapshot, getSnapshot)
  let text: string
  let color = 'text-slate-900 dark:text-slate-100'

  if (phase === 'running') {
    if (runningDisplay === 'hidden') text = 'Solving'
    else if (runningDisplay === 'seconds') text = String(snapshot)
    else text = formatTime(snapshot, precision)
  } else if (phase === 'inspecting' || (inInspection && (phase === 'holding' || phase === 'ready'))) {
    const left = Math.ceil(inspectionLeft / 1000)
    text = inspectionState === 'none' ? String(left) : inspectionState
    color =
      inspectionState === 'none'
        ? left <= 5
          ? 'text-rose-500'
          : left <= 7
            ? 'text-amber-500'
            : 'text-slate-900 dark:text-slate-100'
        : 'text-rose-500'
  } else if (lastResult && !zeroOutAfterSolve && phase !== 'holding' && phase !== 'ready') {
    const { time, penalty } = lastResult
    text = penalty === 'DNF' ? 'DNF' : formatTime(penalty === '+2' ? time + 2000 : time, precision) + (penalty === '+2' ? '+' : '')
    color = 'text-slate-600 dark:text-slate-300'
  } else {
    text = formatTime(0, precision)
    color = 'text-slate-400 dark:text-slate-600'
  }

  if (phase === 'holding') color = 'text-rose-500'
  if (phase === 'ready') color = 'text-emerald-500'

  const decimal = text.match(/^([\d:]+)(\.\d+)(\+?)$/)
  const scale = timerSize / 100

  return (
    <div
      style={{ fontFamily: 'var(--preferred-timer-font, var(--font-timer))', '--timer-scale': scale, '--timer-fit': `${140 / text.length}cqw`, ...(containerSized ? { fontSize: `clamp(1rem, ${Math.min(13 * scale, 140 / text.length)}cqw, ${8 * scale}rem)` } : {}) } as CSSProperties}
      className={`timer-digits max-w-full font-mono leading-none font-semibold tabular-nums tracking-tight transition-colors ${containerSized ? '' : phase === 'running' && runningDisplay === 'hidden' ? 'text-4xl sm:text-5xl md:text-6xl' : 'text-[clamp(3.5rem,13vw,8rem)]'} ${color}`}
    >
      {decimal ? <><span>{decimal[1]}</span><span className="timer-fraction">{decimal[2]}</span>{decimal[3] && <span className="timer-fraction">{decimal[3]}</span>}</> : text}
    </div>
  )
}
