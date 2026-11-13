import { useState } from 'react'
import { Modal } from '../../components/Modal'
import { effectiveTime, formatDate, formatSolve, formatAverage } from '../../lib/format'
import type { Solve } from '../../lib/types'
import { trimCount, trimmedAverage } from '../stats/averages'

/** Chi tiết một average: liệt kê các lần giải, đánh dấu (ngoặc) các giá trị bị bỏ, có thể sao chép */
export function AverageDetailModal({
  title,
  solves,
  value,
  precision,
  onClose,
}: {
  title: string
  solves: Solve[]
  /** Giá trị đã tính sẵn (mo3); nếu không có thì tính trimmed average */
  value?: number
  precision: 2 | 3
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const times = solves.map(effectiveTime)
  const n = solves.length
  const k = n === 3 ? 0 : trimCount(n)
  const avg = value ?? trimmedAverage(times)

  // Xác định chỉ số bị bỏ: k nhỏ nhất và k lớn nhất (theo thứ tự ổn định)
  const order = times.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t || a.i - b.i)
  const trimmed = new Set([...order.slice(0, k), ...order.slice(n - k)].map((x) => x.i))

  const text = [
    `${title}: ${formatAverage(avg, precision)}`,
    ...solves.map((s, i) => {
      const t = formatSolve(s, precision)
      return `${i + 1}. ${trimmed.has(i) ? `(${t})` : t}   ${s.scramble}`
    }),
  ].join('\n')

  return (
    <Modal open title={`${title}: ${formatAverage(avg, precision)}`} onClose={onClose} wide>
      <ol className="space-y-1 text-sm">
        {solves.map((s, i) => (
          <li key={s.id} className="flex gap-3">
            <span className="w-6 text-right text-slate-500">{i + 1}.</span>
            <span className="w-24 font-mono font-semibold tabular-nums">
              {trimmed.has(i) ? `(${formatSolve(s, precision)})` : formatSolve(s, precision)}
            </span>
            <span className="flex-1 font-mono text-xs break-words text-slate-500">{s.scramble}</span>
            <span className="hidden text-xs whitespace-nowrap text-slate-400 sm:inline">{formatDate(s.createdAt)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex justify-end">
        <button
          className="btn-primary"
          onClick={async () => {
            await navigator.clipboard.writeText(text)
            setCopied(true)
          }}
        >
          {copied ? 'Copied' : 'Copy results'}
        </button>
      </div>
    </Modal>
  )
}
