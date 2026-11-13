import { useEffect, useRef, useState } from 'react'
import { TwistyCube, type TwistyCubeHandle } from '../../components/cube/TwistyCube'
import { eventInfo, type EventId } from '../../lib/events'
import { formatTime } from '../../lib/format'
import type { Solve } from '../../lib/types'

/** Phát lại lần giải từ smart cube theo đúng nhịp thời gian thật của từng nước */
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
    window.setTimeout(() => {
      moves.forEach((m, i) => {
        const at = (times[i] ?? i * 200) / speed
        timersRef.current.push(window.setTimeout(() => cubeRef.current?.addMove(m), at))
      })
      const end = ((times[times.length - 1] ?? moves.length * 200) / speed) + 300
      timersRef.current.push(window.setTimeout(() => setPlaying(false), end))
    }, 100)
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
    </div>
  )
}
