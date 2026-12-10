import { useRef } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { ALG_SETS, isAlgSetId } from '@rubik/shared/data/algs'
import { AlgText } from '@rubik/shared/formula/AlgText'
import { catalogHref } from '../learnNavigation'
import { searchCases, searchIndex as index } from './searchIndex'
import '../learn.css'
import './catalog.css'

const filters = [{ id: '', shortName: 'Tất cả' }, ...ALG_SETS]

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const input = useRef<HTMLInputElement>(null)
  const value = params.get('q') ?? ''
  const requestedSet = params.get('set')?.toLowerCase() ?? ''
  const set = isAlgSetId(requestedSet) ? requestedSet : ''
  const matches = searchCases(value)
  const counts = new Map<string, number>()
  for (const { entry } of matches) counts.set(entry.set, (counts.get(entry.set) ?? 0) + 1)
  const results = set ? matches.filter(({ entry }) => entry.set === set) : matches

  function update(name: 'q' | 'set', next: string) {
    const updated = new URLSearchParams(params)
    if (next) updated.set(name, next)
    else updated.delete(name)
    setParams(updated, { replace: name === 'q' })
  }

  function reset() {
    const updated = new URLSearchParams(params)
    updated.delete('q')
    updated.delete('set')
    setParams(updated)
    input.current?.focus()
  }

  return <div className="page-scroll catalog-scroll lore-scroll" lang="vi">
    <div className="catalog-shell formula-page catalog-global-search">
      <nav className="sc-breadcrumb" aria-label="Vị trí">
        <Link to="/">Trang chủ</Link><span aria-hidden>/</span><span aria-current="page">Tìm kiếm</span>
      </nav>
      <header className="catalog-heading">
        <h1>Tìm công thức</h1>
        <p className="catalog-total">{index.length} ca · F2L, OLL và PLL</p>
      </header>
      <div role="search" aria-label="Tìm công thức 3×3">
        <label htmlFor="global-search-q">Tên ca, nhóm hoặc chuỗi xoay</label>
        <div className="catalog-search">
          <Search aria-hidden="true" />
          <input id="global-search-q" type="search" ref={input} value={value} onChange={(event) => update('q', event.target.value)} placeholder="VD: OLL 27 hoặc R U R′" autoComplete="off" spellCheck={false} />
        </div>
        <div className="catalog-groups" role="group" aria-label="Lọc theo bộ công thức">
          {filters.map(({ id, shortName }) => <button key={id} type="button" aria-pressed={set === id} onClick={() => { if (set !== id) update('set', id) }}>
            {shortName} <span>{id ? counts.get(id) ?? 0 : matches.length}</span>
          </button>)}
        </div>
      </div>
      <p className="catalog-list-count" role="status">{results.length ? `${results.length} kết quả` : 'Không tìm thấy ca phù hợp.'}</p>
      {results.length === 0 ? <div className="catalog-empty">
        <p>Thử tên ca, nhóm hoặc chuỗi xoay khác{set && ', hoặc chọn bộ khác'}.</p>
        <button type="button" onClick={reset}>Xóa từ khóa và bộ lọc</button>
      </div> : <ul className="catalog-search-results" aria-label="Kết quả tìm công thức">
        {results.map(({ entry, group, variant }) => <li key={entry.id}>
          <Link className="catalog-search-result" to={catalogHref(entry.set, entry.id)}>
            <div className="catalog-search-result-head">
              <div><p className="catalog-breadcrumb">{entry.set.toUpperCase()} / <span lang="en">{group}</span></p><strong>{entry.name}</strong></div>
              <ArrowRight aria-hidden="true" />
            </div>
            <div className="catalog-standard">
              <span>{variant === 0 ? 'Công thức chuẩn' : `Biến thể ${variant}`}</span>
              <AlgText alg={entry.algs[variant]} className="formula-sequence" />
            </div>
          </Link>
        </li>)}
      </ul>}
    </div>
  </div>
}
