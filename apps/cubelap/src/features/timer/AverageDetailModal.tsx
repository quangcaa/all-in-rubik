import { useState } from 'react'
import { Modal } from '@rubik/shared/components/Modal'
import { effectiveTime, formatDate, formatSolve, formatAverage } from '@rubik/shared/lib/format'
import type { Solve } from '@rubik/shared/lib/types'
import { mean, trimCount, trimmedAverage } from '../stats/averages'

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
  const [open, setOpen] = useState(true)
  const [copyError, setCopyError] = useState(false)
  const times = solves.map(effectiveTime)
  const n = solves.length
  const k = n === 3 ? 0 : trimCount(n)
  const avg = value ?? (n === 3 ? mean(times) : trimmedAverage(times))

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
    <Modal open={open} title={title} onClose={() => setOpen(false)} onExited={onClose} wide>
      <div className="solve-detail-time font-mono">{formatAverage(avg, precision)}</div>
      <p className="average-summary modal-muted">{n} solves · {k ? 'Parentheses mark excluded results.' : 'Mean of all three results.'}</p>
      <ol className="average-list">
        {solves.map((s, i) => (
          <li key={s.id}>
            <span className="average-index">{i + 1}.</span>
            <span className="average-time font-mono">
              {trimmed.has(i) ? `(${formatSolve(s, precision)})` : formatSolve(s, precision)}
            </span>
            <span className="average-scramble font-mono">{s.scramble}</span>
            <span className="average-date">{formatDate(s.createdAt)}</span>
          </li>
        ))}
      </ol>
      <p role="status" className="modal-status modal-muted">{copyError ? 'Could not copy. Please try again.' : copied ? 'Results copied.' : ''}</p>
      <div className="modal-actions">
        <button className="btn-ghost" onClick={() => setOpen(false)}>Done</button>
        <button
          className="btn-primary"
          onClick={async () => {
            try { await navigator.clipboard.writeText(text); setCopied(true); setCopyError(false) }
            catch { setCopyError(true) }
          }}
        >
          {copied ? 'Copied' : 'Copy results'}
        </button>
      </div>
    </Modal>
  )
}
