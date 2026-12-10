import { useMemo, useRef } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { ALG_SETS, PUZZLES, getPuzzle, setsOfPuzzle } from '@rubik/shared/data/algs'
import { AlgText } from '@rubik/shared/formula/AlgText'
import { catalogHref } from '../learnNavigation'
import { searchCases, searchIndex as index } from './searchIndex'
import '../learn.css'
import './catalog.css'

const PAGE_SIZE = 48

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const input = useRef<HTMLInputElement>(null)
  const value = params.get('q') ?? ''
  const puzzle = getPuzzle(params.get('puzzle')?.toLowerCase() ?? '')
  const requestedSet = params.get('set')?.toLowerCase()
  const set = ALG_SETS.find((item) => item.id === requestedSet && (!puzzle || item.puzzle === puzzle.id))
  const matches = useMemo(() => searchCases(value), [value])
  const counts = new Map<string, number>()
  const puzzleMatches = puzzle ? matches.filter(({ entry }) => entry.puzzle === puzzle.id) : matches
  for (const { entry } of puzzleMatches) counts.set(entry.set, (counts.get(entry.set) ?? 0) + 1)
  const results = set ? puzzleMatches.filter(({ entry }) => entry.set === set.id) : puzzleMatches
  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE))
  const page = Math.min(totalPages, Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1))
  const choices = puzzle ? [puzzle] : PUZZLES

  function update(name: 'q' | 'set' | 'puzzle' | 'page', next: string) {
    const updated = new URLSearchParams(params)
    if (name !== 'page') updated.delete('page')
    if (name === 'puzzle') updated.delete('set')
    if (next) updated.set(name, next)
    else updated.delete(name)
    setParams(updated, { replace: name === 'q' })
  }

  function reset() {
    setParams({})
    input.current?.focus()
  }

  return <div className="page-scroll catalog-scroll lore-scroll" lang="vi">
    <div className="catalog-shell formula-page catalog-global-search">
      <nav className="sc-breadcrumb" aria-label="Vị trí">
        <Link to="/">Trang chủ</Link><span aria-hidden>/</span><span aria-current="page">Tìm kiếm</span>
      </nav>
      <header className="catalog-heading">
        <h1>Tìm công thức</h1>
        <p className="catalog-total">{index.length} ca · {PUZZLES.length} loại puzzle</p>
      </header>
      <div role="search" aria-label="Tìm công thức">
        <label htmlFor="global-search-q">Tên ca, bộ, nhóm hoặc chuỗi xoay</label>
        <div className="catalog-search">
          <Search aria-hidden="true" />
          <input id="global-search-q" type="search" ref={input} value={value} onChange={(event) => update('q', event.target.value)} placeholder="VD: OLL 27 hoặc R U R′" autoComplete="off" spellCheck={false} />
        </div>
        <div className="catalog-selects">
          <label>Loại puzzle <select value={puzzle?.id ?? ''} onChange={(event) => update('puzzle', event.target.value)}>
            <option value="">Mọi puzzle</option>
            {PUZZLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Bộ công thức <select value={set?.id ?? ''} onChange={(event) => update('set', event.target.value)}>
            <option value="">Tất cả ({puzzleMatches.length})</option>
            {choices.map(({ id, label }) => <optgroup key={id} label={label}>
              {setsOfPuzzle(id).map((item) => <option key={item.id} value={item.id}>{item.shortName} ({counts.get(item.id) ?? 0})</option>)}
            </optgroup>)}
          </select></label>
        </div>
      </div>
      <p className="catalog-list-count" role="status">{results.length ? `${results.length} kết quả` : 'Không tìm thấy ca phù hợp.'}</p>
      {results.length === 0 ? <div className="catalog-empty">
        <p>Thử tên ca, nhóm hoặc chuỗi xoay khác, hoặc thay đổi bộ lọc.</p>
        <button type="button" onClick={reset}>Xóa từ khóa và bộ lọc</button>
      </div> : <ul className="catalog-search-results" aria-label="Kết quả tìm công thức">
        {results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ entry, group, variant, set: resultSet }) => <li key={entry.id}>
          <Link className="catalog-search-result" to={catalogHref(entry.puzzle, entry.set, entry.id)}>
            <div className="catalog-search-result-head">
              <div><p className="catalog-breadcrumb">{getPuzzle(entry.puzzle)?.label} / {resultSet.shortName} / <span lang="en">{group}</span></p><strong>{entry.name}</strong></div>
              <ArrowRight aria-hidden="true" />
            </div>
            <div className="catalog-standard">
              {entry.algs[variant] ? <><span>{variant === 0 ? 'Công thức chuẩn' : `Biến thể ${variant}`}</span><AlgText alg={entry.algs[variant]} className="formula-sequence" /></> : <span>Chưa có công thức</span>}
            </div>
          </Link>
        </li>)}
      </ul>}
      {totalPages > 1 && <nav className="catalog-pagination" aria-label="Trang kết quả">
        <button type="button" disabled={page === 1} onClick={() => update('page', page === 2 ? '' : String(page - 1))}>Trang trước</button>
        <span aria-live="polite">Trang {page} / {totalPages}</span>
        <button type="button" disabled={page === totalPages} onClick={() => update('page', String(page + 1))}>Trang sau</button>
      </nav>}
    </div>
  </div>
}
