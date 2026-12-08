import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { ALG_SETS, casesOfSet, getGroupName, groupsOfSet, isAlgSetId, stickeringOfSet } from '../../../data/algs'
import type { AlgSetId, LearnStatus } from '../../../lib/types'
import { FormulaDiagram } from '../FormulaDiagram'
import { LearnNav } from '../LearnNav'
import { FORMULA_LANDING } from '../learnNavigation'
import { AlgText, STATUS_DOT, STATUS_LABEL, useAlgProgressMap } from '../shared'

const STATUS_FILTERS: { value: 'all' | LearnStatus; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'unknown', label: 'Not learned' },
  { value: 'learning', label: 'Learning' },
  { value: 'learned', label: 'Learned' },
]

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
  const info = ALG_SETS.find((s) => s.id === setId)!
  const groups = groupsOfSet(setId)
  const cases = casesOfSet(setId)
  const stickering = stickeringOfSet(setId)
  const learned = cases.filter((c) => progress.get(c.id)?.status === 'learned').length
  const q = query.trim().toLowerCase()
  const visible = cases.filter((c) => {
    const saved = progress.get(c.id)
    return (group === 'all' || c.group === group)
      && (!q || [c.id, c.name, ...c.algs, saved?.customAlg, getGroupName(setId, c.group)].some((value) => value?.toLowerCase().includes(q)))
      && (statusFilter === 'all' || (saved?.status ?? 'unknown') === statusFilter)
  })
  const resetFilters = () => { setGroup('all'); setQuery(''); setStatusFilter('all') }

  return (
    <div className="learn-page formula-page">
      <LearnNav />
      <header className="formula-heading">
        <h1>{info.name}</h1>
        <p className="text-sm text-muted-foreground">{cases.length} cases · {learned} learned</p>
      </header>
      <div className="formula-filters learn-surface">
        <Input className="min-h-11 min-w-0" placeholder="Search cases or algorithms" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search cases" />
        <NavbarDropdown label="Algorithm group" value={group} onChange={(value) => { setGroup(value); setQuery('') }} maxWidth={225}
          options={[{ value: 'all', label: 'All groups' }, ...groups.map((g) => ({ value: g.id, label: g.name }))]} />
        <NavbarDropdown label="Learning status" value={statusFilter} options={STATUS_FILTERS} onChange={setStatusFilter} />
        {(q || group !== 'all' || statusFilter !== 'all') && <Button variant="ghost" className="min-h-11" onClick={resetFilters}>Clear filters</Button>}
      </div>
      <section className="flex min-w-0 flex-col gap-3" aria-label="Algorithm cases">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 break-words text-sm font-semibold">{q ? `Results for “${query.trim()}”` : group === 'all' ? 'All cases' : getGroupName(setId, group)}</h2>
          <span className="shrink-0 text-xs text-muted-foreground" role="status">{visible.length} shown</span>
        </div>
        {visible.length === 0 ? (
          <p className="learn-surface p-4 text-sm text-muted-foreground">No cases match these filters.</p>
        ) : (
          <div className="formula-grid">
            {visible.map((c) => {
              const saved = progress.get(c.id)
              const status = saved?.status ?? 'unknown'
              const alg = saved?.customAlg?.trim() || c.algs[saved?.chosenAlg ?? 0] || c.algs[0]
              return (
                <Link key={c.id} to={`/learn/${setId}/${c.id}`} className="learn-case-card formula-recognition p-3">
                  {c.setup && <FormulaDiagram setup={c.setup} stickering={c.stickering ?? stickering} lastLayer={setId !== 'f2l'} label={`Recognition: ${c.name}`} />}
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{c.name}</h3>
                    <AlgText alg={alg} className="formula-sequence mt-1 block text-sm" />
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span className={`size-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
                      {STATUS_LABEL[status]} · {c.algs.length} {c.algs.length === 1 ? 'variant' : 'variants'}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
