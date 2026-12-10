import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ALG_SETS, PUZZLES, getCase, getPuzzle, setsOfPuzzle, type AlgSetId, type PuzzleId } from '@rubik/shared/data/algs'
import { formatPracticeTime, practiceRule, summarizeAttempts, trainerHref } from './practice'
import { usePracticeAttempts } from './usePracticeAttempts'
import './practice.css'

export default function StatsPage() {
  const { attempts, error } = usePracticeAttempts()
  const [filter, setFilter] = useState<AlgSetId | 'all'>('all')
  const [puzzle, setPuzzle] = useState<PuzzleId | 'all'>('all')
  const sets = puzzle === 'all' ? ALG_SETS : setsOfPuzzle(puzzle)
  const rows = useMemo(() => [...summarizeAttempts(attempts ?? [])].flatMap(([id, summary]) => {
    const entry = getCase(id)
    return entry ? [{ entry, summary }] : []
  }).sort((a, b) => a.entry.id.localeCompare(b.entry.id)), [attempts])
  const visible = rows.filter(({ entry }) => (puzzle === 'all' || entry.puzzle === puzzle) && (filter === 'all' || entry.set === filter))
  const count = visible.reduce((total, { summary }) => total + summary.count, 0)
  const filterLabel = filter === 'all' ? getPuzzle(puzzle)?.label : sets.find(({ id }) => id === filter)?.shortName
  const trainingLink = filter !== 'all' ? trainerHref(filter) : puzzle === 'all' ? '/t' : `/t?puzzle=${puzzle}`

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
        <div className="practice-stats-controls">
          <label>Loại khối <select id="practice-stats-puzzle" value={puzzle} onChange={(event) => {
            const nextPuzzle = getPuzzle(event.target.value)?.id ?? 'all'
            setPuzzle(nextPuzzle)
            if (nextPuzzle !== 'all' && !setsOfPuzzle(nextPuzzle).some(({ id }) => id === filter)) setFilter('all')
          }}>
            <option value="all">Tất cả</option>{PUZZLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Bộ công thức <select id="practice-stats-set" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
            <option value="all">Tất cả</option>{sets.map(({ id, shortName, puzzle: setPuzzleId }) => <option key={id} value={id}>
              {puzzle === 'all' && `${getPuzzle(setPuzzleId)?.label} · `}{shortName}
            </option>)}
          </select></label>
          <p role="status">{count} lượt đã lưu · {visible.length} ca đã luyện</p>
        </div>
        {visible.length ? <div className="practice-table-wrap"><table>
          <caption className="sr-only">Thời gian tốt nhất và trung bình theo ca</caption>
          <thead><tr><th scope="col">Ca</th><th scope="col">Best</th><th scope="col">Avg</th><th scope="col">Lượt</th></tr></thead>
          <tbody>{visible.map(({ entry, summary }) => <tr key={entry.id}>
            <th scope="row"><Link className="lore-text-link" to={trainerHref(entry.set, entry.id)}>{entry.name}</Link></th>
            <td>{formatPracticeTime(summary.best)}</td><td>{formatPracticeTime(summary.average)}</td><td>{summary.count}</td>
          </tr>)}</tbody>
        </table></div> : <p>{filterLabel ? `Chưa có lượt hợp lệ cho ${filterLabel}.` : 'Chưa có lượt luyện hợp lệ được lưu.'} <Link className="lore-text-link" to={trainingLink}>Bắt đầu luyện</Link></p>}
      </section>}
  </div></div>
}
