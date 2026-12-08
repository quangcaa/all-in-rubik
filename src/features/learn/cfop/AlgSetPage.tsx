import { memo, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronRightIcon } from '../../../components/layout/icons'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { casesOfSet, groupsOfSet, isAlgSetId, stickeringOfSet, type AlgCase } from '../../../data/algs'
import type { AlgSetId, LearnStatus } from '../../../lib/types'
import { FormulaDiagram } from '../FormulaDiagram'
import { LearnNav } from '../LearnNav'
import { FORMULA_LANDING } from '../learnNavigation'
import { AlgText, FORMULA_STATUS_LABEL, useAlgProgressMap } from '../shared'

const STATUS_FILTERS = [
  { value: 'all', label: 'Mọi trạng thái' },
  ...Object.entries(FORMULA_STATUS_LABEL).map(([value, label]) => ({ value, label })),
]
const SET_TITLE: Record<AlgSetId, string> = { f2l: 'Ghép hai tầng đầu', oll: 'Định hướng tầng cuối', pll: 'Hoán vị tầng cuối' }

const CaseCard = memo(function CaseCard({ entry, index, status, custom }: { entry: AlgCase; index: number; status: LearnStatus; custom?: string }) {
  const alg = entry.algs[index]
  return (
    <Link to={`/learn/${entry.set}/${entry.id}`} className="learn-case-card formula-case">
      <FormulaDiagram alg={alg} stickering={entry.stickering ?? (entry.set === 'f2l' ? 'LS' : stickeringOfSet(entry.set))} lastLayer={entry.set !== 'f2l'} label={custom ? `Hình tham chiếu ${entry.name}, không minh họa công thức riêng` : `Nhận diện ${entry.name}, công thức ${index + 1}`} />
      <div className="formula-case-body">
        <h3>{entry.name}</h3>
        <AlgText alg={custom || alg} className="formula-sequence" />
        <p className="formula-meta">
          {entry.algs.length} công thức{custom && ' · Bản riêng, hình tham chiếu'}{status !== 'unknown' && ` · ${FORMULA_STATUS_LABEL[status]}`}
        </p>
      </div>
      <span className="formula-arrow" aria-hidden="true"><ChevronRightIcon /></span>
    </Link>
  )
})

export default function AlgSetPage({ initialSet }: { initialSet?: string } = {}) {
  const { set = initialSet } = useParams()
  if (!set || !isAlgSetId(set)) return <Navigate to={FORMULA_LANDING} replace />
  return <AlgSetContent key={set} setId={set} />
}

function AlgSetContent({ setId }: { setId: AlgSetId }) {
  const progress = useAlgProgressMap()
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const searchField = useRef<HTMLInputElement>(null)
  const groups = groupsOfSet(setId)
  const cases = casesOfSet(setId)
  const learned = cases.filter((c) => progress.get(c.id)?.status === 'learned').length
  const q = query.trim().toLowerCase()
  const visibleGroups = groups.flatMap((g) => {
    if (group !== 'all' && g.id !== group) return []
    const entries = cases.filter((c) => {
      if (c.group !== g.id) return false
      const saved = progress.get(c.id)
      return (!q || [c.id, c.name, ...c.algs, saved?.customAlg, g.name].some((value) => value?.toLowerCase().includes(q)))
        && (statusFilter === 'all' || (saved?.status ?? 'unknown') === statusFilter)
    })
    return entries.length ? [{ ...g, entries }] : []
  })
  const visibleCount = visibleGroups.reduce((count, g) => count + g.entries.length, 0)
  const filtered = q || group !== 'all' || statusFilter !== 'all'
  const resetFilters = () => {
    setGroup('all')
    setQuery('')
    setStatusFilter('all')
    searchField.current?.focus()
  }

  return (
    <div className="learn-page formula-page" lang="vi">
      <LearnNav />
      <header className="formula-heading">
        <div className="formula-title"><h1>{setId.toUpperCase()}</h1><p>{SET_TITLE[setId]}</p></div>
        <p className="formula-meta">{cases.length} trường hợp · Đã thuộc {learned}</p>
      </header>
      <div className="formula-filters">
        <Input ref={searchField} className="min-h-11 min-w-0 text-base" type="search" placeholder="Tên ca hoặc công thức" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm trường hợp" />
        <NavbarDropdown label="Nhóm công thức" value={group} onChange={(value) => { setGroup(value); setQuery('') }} maxWidth={225}
          options={[{ value: 'all', label: 'Mọi nhóm' }, ...groups.map((g) => ({ value: g.id, label: g.name }))]} />
        <NavbarDropdown label="Trạng thái học" value={statusFilter} options={STATUS_FILTERS} onChange={setStatusFilter} />
        {filtered && <Button variant="ghost" className="min-h-11" onClick={resetFilters}>Xóa bộ lọc</Button>}
      </div>
      <p className={filtered ? 'formula-meta' : 'sr-only'} role="status">{filtered && q ? `“${query.trim()}” · ` : ''}{visibleCount} / {cases.length} trường hợp</p>
      {visibleCount === 0 ? (
        <p className="formula-empty">Không có trường hợp phù hợp.</p>
      ) : (
        <div className="formula-groups">
          {visibleGroups.map((g) => (
            <section key={g.id} aria-labelledby={`formula-group-${g.id}`}>
              <header className="formula-group-heading">
                <h2 id={`formula-group-${g.id}`} lang="en">{g.name}</h2>
                <span className="formula-meta">{g.entries.length} trường hợp</span>
              </header>
              <div className="formula-grid">
                {g.entries.map((entry) => {
                  const saved = progress.get(entry.id)
                  return <CaseCard key={entry.id} entry={entry} index={entry.algs[saved?.chosenAlg ?? 0] ? saved?.chosenAlg ?? 0 : 0} status={saved?.status ?? 'unknown'} custom={saved?.customAlg?.trim()} />
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
