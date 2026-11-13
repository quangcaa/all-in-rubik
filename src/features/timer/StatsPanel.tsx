import { useMemo, useState, type CSSProperties } from 'react'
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

export function StatsPanel({ solves, times, averages, precision }: Props) {
  const [detail, setDetail] = useState<{ title: string; from: number; to: number } | null>(null)

  const rows = useMemo(() => {
    const single = averageStat(times, 1)
    const mo3 = averageStat(times, 3)
    return [
      { ...single, label: 'single' },
      { ...mo3, label: 'mo3' },
      ...averages.map((n) => ({ ...averageStat(times, n), label: `ao${n}` })),
    ]
  }, [times, averages])

  const summary = useMemo(() => sessionSummary(times), [times])
  const f = (v: number, n: number) => n === 1 ? formatTime(v, precision) : formatAverage(v, precision)

  const open = (label: string, n: number, endIndex: number) => {
    if (endIndex < 0 || n <= 1) return
    setDetail({ title: label, from: endIndex - n + 1, to: endIndex })
  }

  return (
    <>
      <div style={{ '--stat-count': rows.length + 1 } as CSSProperties} className="cube-stats-grid flex divide-x divide-slate-200/70 overflow-x-auto dark:divide-slate-800">
        {rows.map((r) => (
          <div key={r.label} className="min-w-[5rem] flex-1 px-2 py-2 text-center">
            <div className="text-2xs font-medium text-slate-400 dark:text-slate-500">{r.label}</div>
            <button
              type="button"
              onClick={() => open(`${r.label} current`, r.n, times.length - 1)}
              title={`${r.label} current`}
              className="block w-full truncate font-mono text-base font-semibold tabular-nums text-slate-900 transition-colors hover:text-indigo-500 dark:text-slate-100 dark:hover:text-indigo-400"
            >
              {f(r.current, r.n)}
            </button>
            <button
              type="button"
              onClick={() => open(`${r.label} best`, r.n, r.bestIndex)}
              title={`${r.label} best`}
              className="block w-full truncate font-mono text-2xs tabular-nums text-slate-400 transition-colors hover:text-indigo-500 dark:text-slate-500 dark:hover:text-indigo-400"
            >
              best {f(r.best, r.n)}
            </button>
          </div>
        ))}
        <div className="min-w-[5rem] flex-1 px-2 py-2 text-center">
          <div className="text-2xs font-medium text-slate-400 dark:text-slate-500">mean</div>
          <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">{formatAverage(summary.mean, precision)}</div>
          <div className="font-mono text-2xs tabular-nums text-slate-400 dark:text-slate-500">{summary.solved}/{summary.count} solves</div>
        </div>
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
