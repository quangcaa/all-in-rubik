import { useEffect, useRef, useState } from 'react'
import { TwistyCube, type TwistyCubeHandle } from '@rubik/shared/components/cube/TwistyCube'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'
import { formatTime } from '@rubik/shared/lib/format'
import type { Solve } from '@rubik/shared/lib/types'
import { analyzeCfop, CFOP_PHASES, CROSS_FACES, type CfopAnalysis, type CrossFace } from './cfop-analysis'

const STATE_MESSAGES = {
  'missing-scramble': 'No scramble was recorded.',
  'missing-moves': 'No moves were recorded.',
  'invalid-scramble': 'The scramble is not valid 3×3 notation.',
  'invalid-moves': 'The move log contains invalid 3×3 notation.',
  'not-solved': 'The moves do not solve this scramble. The log may be incomplete or the scramble may not match.',
  'unexpected-solved': 'The cube is solved before the end of the log. The scramble and moves do not match a single recorded solve.',
  unavailable: 'Could not analyze this solve.',
}

const TIMING_MESSAGES = {
  missing: 'No move timestamps were recorded.',
  incomplete: 'The timestamp count does not match the move count.',
  invalid: 'The timestamps do not follow the smart-cube format (nondecreasing milliseconds starting at 0).',
  nonmatching: 'The last timestamp does not match the raw recorded solve time.',
}

function formatSplit(ms: number) {
  return ms < 10 ? '<0.01 s' : formatTime(ms)
}

function CfopSplits({ solve }: { solve: Solve }) {
  const { scramble, moves, moveTimes, time } = solve
  const [selection, setSelection] = useState<CrossFace | 'auto'>('auto')
  const [loaded, setLoaded] = useState<{ scramble: string; moves: typeof moves; moveTimes: typeof moveTimes; time: number; result: CfopAnalysis }>()
  useEffect(() => {
    let active = true
    const accept = (result: CfopAnalysis) => {
      if (active) setLoaded({ scramble, moves, moveTimes, time, result })
    }
    void analyzeCfop({ scramble, moves, moveTimes, time }).then(accept, () => accept({ status: 'unavailable' }))
    return () => { active = false }
  }, [scramble, moves, moveTimes, time])
  const result = loaded && loaded.scramble === scramble && loaded.moves === moves && loaded.moveTimes === moveTimes && Object.is(loaded.time, time)
    ? loaded.result : undefined
  const face = selection === 'auto' ? (result?.status === 'ready' ? result.suggestedFace : null) : selection

  return <section aria-label="CFOP analysis" className="mt-4 space-y-2 rounded-lg border border-[var(--timer-border)] p-3 text-xs">
    <h3 className="text-sm font-semibold">CFOP analysis</h3>
    {!result ? <p role="status">Analyzing recorded moves…</p> : result.status !== 'ready' ? <p>{STATE_MESSAGES[result.status]}</p> : <>
      <label className="flex items-center gap-2">
        Cross face
        <select className="input py-0.5" value={selection} onChange={(e) => setSelection(e.target.value as typeof selection)}>
          <option value="auto">{result.suggestedFace ? `Auto (${result.suggestedFace})` : 'Auto (ambiguous)'}</option>
          {CROSS_FACES.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      {!face ? <p>Choose a Cross face to view splits. The move log does not identify a unique face.</p> : <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {result.faces[face].map(({ move, skipped, durationMs }, i) => <div key={CFOP_PHASES[i]}>
          <dt className="font-semibold">{CFOP_PHASES[i]}</dt>
          <dd>{skipped ? (move === 0 ? 'Already done' : 'No separate split') : durationMs === null ? 'Time unknown' : formatSplit(durationMs)}</dd>
          <dd className="modal-muted">{move === 0 ? 'At scramble' : `Through move ${move}`}</dd>
        </div>)}
      </dl>}
      {result.timing.status === 'recorded'
        ? <p><strong>Move-log total:</strong> {formatSplit(result.timing.totalMs)} · First to last recorded move, before penalties; excludes inspection and time before the first move.</p>
        : <p><strong>Timing unavailable.</strong> {TIMING_MESSAGES[result.timing.status]} Move checkpoints are still shown when a face is selected.</p>}
      <p className="modal-muted">Faces use the solved notation frame, not a fixed physical color. Splits are inferred from the first matching cube states, not the solver’s intent. Phases reached on the same move have no separate split. Bluetooth timestamps can be delayed or tied.</p>
    </>}
  </section>
}

/** Phát lại lần giải từ smart cube theo nhịp thời gian ghi được của từng nước */
export function SolveReplay({ solve, event }: { solve: Solve; event: EventId }) {
  const cubeRef = useRef<TwistyCubeHandle>(null)
  const timersRef = useRef<number[]>([])
  const [playing, setPlaying] = useState(false)
  const [key, setKey] = useState(0)
  const moves = (solve.moves ?? '').split(/\s+/).filter(Boolean)
  const times = solve.moveTimes ?? []
  const [speed, setSpeed] = useState(1)

  const clear = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
  }

  useEffect(() => clear, [])

  const play = () => {
    clear()
    // Tạo lại player để quay về trạng thái scramble
    setKey((k) => k + 1)
    setPlaying(true)
    timersRef.current.push(window.setTimeout(() => {
      moves.forEach((m, i) => {
        const at = (times[i] ?? i * 200) / speed
        timersRef.current.push(window.setTimeout(() => cubeRef.current?.addMove(m), at))
      })
      const end = ((times[times.length - 1] ?? moves.length * 200) / speed) + 300
      timersRef.current.push(window.setTimeout(() => setPlaying(false), end))
    }, 100))
  }

  const stop = () => {
    clear()
    setPlaying(false)
  }

  const tps = times.length && solve.time ? (moves.length / (solve.time / 1000)).toFixed(2) : '-'

  return (
    <div className="mt-3 space-y-2">
      <div className="mx-auto h-64 w-full max-w-md">
        <TwistyCube key={key} ref={cubeRef} puzzle={eventInfo(event).puzzle} setupAlg={solve.scramble} hintFacelets="floating" />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <button className="btn-primary" onClick={playing ? stop : play}>
          {playing ? 'Stop' : 'Replay'}
        </button>
        <label className="flex items-center gap-1">
          Speed
          <select className="input py-0.5" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {[0.25, 0.5, 1, 2, 4].map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
        </label>
        <span className="text-slate-500">
          {moves.length} moves · {tps} TPS · {formatTime(solve.time)}
        </span>
      </div>
      <p className="max-h-24 overflow-auto rounded-lg bg-slate-100 p-2 font-mono text-xs break-words dark:bg-slate-800">{solve.moves}</p>
      {eventInfo(event).puzzle === '3x3x3' && <CfopSplits solve={solve} />}
    </div>
  )
}
