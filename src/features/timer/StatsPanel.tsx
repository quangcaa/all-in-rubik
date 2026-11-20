import { useMemo, useState } from 'react'
import { averageStat, mean, sessionSummary } from '../stats/averages'
import { formatAverage, formatTime } from '../../lib/format'
import type { Solve } from '../../lib/types'
import { AverageDetailModal } from './AverageDetailModal'

interface Props {
  solves: Solve[]
  times: number[]
  averages: number[]
  precision: 2 | 3
}

export function StatsPanel({ solves, times, precision }: Props) {
  const [detail, setDetail] = useState<{ title: string; from: number; to: number } | null>(null)

  const rows = useMemo(() => [3, 5, 12].map((n) => ({
    ...averageStat(times, n),
    label: n === 3 ? 'mo3' : `ao${n}`,
  })), [times])
  const summary = useMemo(() => sessionSummary(times), [times])

  const open = (label: string, n: number, endIndex: number) => {
    if (endIndex < n - 1 || endIndex >= times.length || endIndex >= solves.length) return
    setDetail({ title: label, from: endIndex - n + 1, to: endIndex })
  }

  return (
    <>
      <div className="cube-stats-grid">
        <div className="cube-stat-cell cube-stat-pb">
          <span className="cube-stat-label">PB</span>
          <span className="cube-stat-value">{formatTime(summary.best, precision)}</span>
        </div>
        <div className="cube-stat-cell">
          <span className="cube-stat-label">Worst</span>
          <span className="cube-stat-value" style={{ color: '#dc2626' }}>{formatTime(summary.worst, precision)}</span>
        </div>
        <div className="cube-stat-cell">
          <span className="cube-stat-label">Mean</span>
          <span className="cube-stat-value">{formatAverage(summary.mean, precision)}</span>
        </div>
        {rows.map((r) => (
          <button
            key={`${r.label}-current`}
            type="button"
            className="cube-stat-cell"
            disabled={times.length < r.n || solves.length < times.length}
            onClick={() => open(`${r.label} current`, r.n, times.length - 1)}
            title={`${r.label} current`}
          >
            <span className="cube-stat-label">{r.label}</span>
            <span className="cube-stat-value">{formatAverage(r.current, precision)}</span>
          </button>
        ))}
        {rows.map((r) => (
          <button
            key={`${r.label}-best`}
            type="button"
            className="cube-stat-cell"
            disabled={r.bestIndex < r.n - 1 || r.bestIndex >= solves.length}
            onClick={() => open(`${r.label} best`, r.n, r.bestIndex)}
            title={`${r.label} best`}
          >
            <span className="cube-stat-label">{r.label} best</span>
            <span className="cube-stat-value">{formatAverage(r.best, precision)}</span>
          </button>
        ))}
      </div>
      {detail && (
        <AverageDetailModal
          title={detail.title}
          solves={solves.slice(detail.from, detail.to + 1)}
          value={detail.to - detail.from + 1 === 3 ? mean(times.slice(detail.from, detail.to + 1)) : undefined}
          precision={precision}
          onClose={() => setDetail(null)}
        />
      )}
    </>
  )
}
