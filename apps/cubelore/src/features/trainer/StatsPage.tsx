import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ALG_SETS, casesOfSet } from '@rubik/shared/data/algs'
import type { AlgSetId } from '@rubik/shared/lib/types'
import { formatPracticeTime, practiceRule, summarizeAttempts, trainerHref } from './practice'
import { usePracticeAttempts } from './usePracticeAttempts'
import './practice.css'

export default function StatsPage() {
  const { attempts, error } = usePracticeAttempts()
  const [filter, setFilter] = useState<AlgSetId | 'all'>('all')
  const summaries = useMemo(() => summarizeAttempts(attempts ?? []), [attempts])
  const visible = ALG_SETS.filter(({ id }) => filter === 'all' || id === filter).flatMap(({ id }) => casesOfSet(id))
    .flatMap((entry) => { const summary = summaries.get(entry.id); return summary ? [{ entry, summary }] : [] })
  const count = visible.reduce((total, { summary }) => total + summary.count, 0)

  return <div className="page-scroll lore-scroll"><div className="lore-sheet practice-sheet">
    <nav className="sc-breadcrumb" aria-label="Vị trí">
      <Link to="/">Trang chủ</Link><span aria-hidden>/</span><Link to="/t">Luyện tập</Link><span aria-hidden>/</span><span aria-current="page">Thống kê</span>
    </nav>
    <header className="practice-head"><h1 className="lore-title">Thống kê luyện tập</h1>
      <Link className="lore-action lore-primary" to="/t">Luyện công thức →</Link></header>
    <p className="practice-rule">{practiceRule}</p>
    {error ? <p role="alert">Không đọc được lượt luyện đã lưu trên thiết bị này.</p> : !attempts ? <p role="status">Đang tải lượt luyện…</p> :
      <section className="practice-panel practice-stats" aria-labelledby="practice-stats-title">
        <h2 id="practice-stats-title">Kết quả theo ca</h2>
        <div className="practice-stats-controls"><label htmlFor="practice-stats-set">Bộ công thức</label>
          <select id="practice-stats-set" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
            <option value="all">Tất cả</option>{ALG_SETS.map(({ id, shortName }) => <option key={id} value={id}>{shortName}</option>)}
          </select>
          <p role="status">{count} lượt đã lưu · {visible.length} ca đã luyện</p>
        </div>
        {visible.length ? <div className="practice-table-wrap"><table>
          <caption className="sr-only">Thời gian tốt nhất và trung bình theo ca</caption>
          <thead><tr><th scope="col">Ca</th><th scope="col">Best</th><th scope="col">Avg</th><th scope="col">Lượt</th></tr></thead>
          <tbody>{visible.map(({ entry, summary }) => <tr key={entry.id}>
            <th scope="row"><Link className="lore-text-link" to={trainerHref(entry.set, entry.id)}>{entry.name}</Link></th>
            <td>{formatPracticeTime(summary.best)}</td><td>{formatPracticeTime(summary.average)}</td><td>{summary.count}</td>
          </tr>)}</tbody>
        </table></div> : <p>{filter === 'all' ? 'Chưa có lượt luyện hợp lệ được lưu.' : `Chưa có lượt hợp lệ cho ${filter.toUpperCase()}.`} <Link className="lore-text-link" to={filter === 'all' ? '/t' : trainerHref(filter)}>Bắt đầu luyện</Link></p>}
      </section>}
  </div></div>
}
