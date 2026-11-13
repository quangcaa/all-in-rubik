import { formatTime } from '../../lib/format'
import type { Penalty } from '../../lib/types'
import type { TimerPhase } from './useTimer'

interface Props {
  phase: TimerPhase
  elapsed: number
  inspectionLeft: number
  inspectionState: Penalty
  precision: 2 | 3
  runningDisplay: 'full' | 'seconds' | 'hidden'
  /** Last solve result shown while idle (includes penalty) */
  lastResult?: { time: number; penalty: Penalty } | null
  /** true while inspecting, including holding to start */
  inInspection: boolean
  containerSized?: boolean
}

export function TimerDisplay({
  phase,
  elapsed,
  inspectionLeft,
  inspectionState,
  precision,
  runningDisplay,
  lastResult,
  inInspection,
  containerSized = false,
}: Props) {
  let text: string
  let color = 'text-slate-900 dark:text-slate-100'

  if (phase === 'running') {
    if (runningDisplay === 'hidden') text = 'Solving'
    else if (runningDisplay === 'seconds') text = String(Math.floor(elapsed / 1000))
    else text = formatTime(elapsed, precision)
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
  } else if (lastResult && phase !== 'holding' && phase !== 'ready') {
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

  return (
    <div
      style={containerSized ? { fontSize: `clamp(1rem, ${Math.min(13, 140 / text.length)}cqw, 8rem)` } : undefined}
      className={`timer-digits max-w-full font-mono leading-none font-semibold tabular-nums tracking-tight transition-colors ${containerSized ? '' : phase === 'running' && runningDisplay === 'hidden' ? 'text-4xl sm:text-5xl md:text-6xl' : 'text-[clamp(3.5rem,13vw,8rem)]'} ${color}`}
    >
      {decimal ? <><span>{decimal[1]}</span><span className="timer-fraction">{decimal[2]}</span>{decimal[3] && <span className="timer-fraction">{decimal[3]}</span>}</> : text}
    </div>
  )
}
