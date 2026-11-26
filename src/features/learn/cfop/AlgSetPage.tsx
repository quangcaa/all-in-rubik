import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { TwistyCube } from '../../../components/cube/TwistyCube'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { ALG_SETS, casesOfSet, getGroupName, groupsOfSet, isAlgSetId, stickeringOfSet, type AlgCase } from '../../../data/algs'
import type { LearnStatus } from '../../../lib/types'
import { LearnNav } from '../LearnNav'
import { STATUS_DOT, STATUS_LABEL, useAlgProgressMap } from '../shared'

const STATUS_FILTERS: { value: 'all' | LearnStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unknown', label: 'Not learned' },
  { value: 'learning', label: 'Learning' },
  { value: 'learned', label: 'Learned' },
]

export default function AlgSetPage() {
  const { set } = useParams()
  const progress = useAlgProgressMap()
  const setId = set && isAlgSetId(set) ? set : null
  const [group, setGroup] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | LearnStatus>('all')

  useEffect(() => {
    setGroup(null)
    setQuery('')
    setStatusFilter('all')
  }, [setId])

  if (!setId) return <Navigate to="/learn" replace />

  const info = ALG_SETS.find((s) => s.id === setId)!
  const groups = groupsOfSet(setId)
  const cases = casesOfSet(setId)
  const stickering = stickeringOfSet(setId)
  const is2DLL = setId === 'oll' || setId === 'pll'
  const learned = cases.filter((c) => progress.get(c.id)?.status === 'learned').length
  const totalPct = cases.length ? Math.round((learned / cases.length) * 100) : 0
  const learnedInGroup = (groupId: string) =>
    cases.filter((c) => c.group === groupId && progress.get(c.id)?.status === 'learned').length
  const defaultGroup = groups.find((g) => cases.some((c) => c.group === g.id && progress.get(c.id)?.status !== 'learned'))?.id ?? groups[0]?.id ?? ''
  const activeGroup = group ?? defaultGroup
  const activeGroupInfo = groups.find((g) => g.id === activeGroup)
  const q = query.trim().toLowerCase()
  const matches = (c: AlgCase) => !q || `${c.name} ${c.algs.join(' ')} ${getGroupName(setId, c.group)}`.toLowerCase().includes(q)
  const visible = cases.filter((c) => q || c.group === activeGroup).filter(matches)
    .filter((c) => statusFilter === 'all' || (progress.get(c.id)?.status ?? 'unknown') === statusFilter)
  const filtersActive = q.length > 0 || statusFilter !== 'all'
  const resetFilters = () => { setQuery(''); setStatusFilter('all') }

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-2">
          <div className="eyebrow">{info.shortName} · {cases.length} cases</div>
          <h1 className="learn-title">{info.name}</h1>
          <p className="learn-description">{info.description}</p>
        </div>
        <div className="flex items-center gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground"><span className="metric font-semibold text-foreground">{learned}</span>/{cases.length} learned</p>
            <div role="progressbar" aria-label="Learned cases" aria-valuenow={totalPct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-36 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${totalPct}%` }} />
            </div>
          </div>
          <Button asChild variant="outline"><Link to="/trainer">Trainer</Link></Button>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="learn-surface p-3 lg:sticky lg:top-6" aria-label="Algorithm groups">
          <div className="lg:hidden">
            <NavbarDropdown label="Algorithm group" value={activeGroup} onChange={setGroup}
              options={groups.map((g) => ({ value: g.id, label: `${g.name} (${learnedInGroup(g.id)}/${cases.filter((c) => c.group === g.id).length})` }))} />
          </div>
          <div className="hidden lg:block">
            <h2 className="eyebrow px-3 py-2">Groups</h2>
            <div className="flex max-h-[calc(100vh-12rem)] flex-col gap-1 overflow-y-auto">
              {groups.map((g) => {
                const total = cases.filter((c) => c.group === g.id).length
                const count = learnedInGroup(g.id)
                const active = g.id === activeGroup && !q
                return <button key={g.id} type="button" aria-pressed={active} className="learn-group" data-active={active}
                  onClick={() => { setGroup(g.id); setQuery('') }}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{g.name}</span>
                    <span className="metric shrink-0 text-xs text-muted-foreground">{count}/{total}</span>
                  </span>
                  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full bg-primary" style={{ width: `${total ? count / total * 100 : 0}%` }} />
                  </span>
                </button>
              })}
            </div>
          </div>
        </aside>
        <section className="flex min-w-0 flex-col gap-5" aria-label="Algorithm cases">
          <div className="learn-surface flex flex-wrap items-center gap-3 p-4">
            <Input className="min-w-44 flex-1" placeholder="Search cases or algorithms" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search cases" />
            <NavbarDropdown label="Learning status" value={statusFilter} options={STATUS_FILTERS}
              onChange={(value) => setStatusFilter(value as 'all' | LearnStatus)} />
            {filtersActive && <Button variant="ghost" size="sm" onClick={resetFilters}>Clear</Button>}
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">{q ? `Results for “${query.trim()}”` : activeGroupInfo?.name ?? 'Cases'}</h2>
              {!q && activeGroupInfo?.description && <p className="mt-1 text-sm text-muted-foreground">{activeGroupInfo.description}</p>}
            </div>
            <span className="shrink-0 text-xs text-muted-foreground" role="status">{visible.length} shown</span>
          </div>
          {visible.length === 0 ? (
            <section className="learn-surface flex flex-col items-center gap-3 px-6 py-16 text-center" aria-label="No matching cases">
              <h3 className="font-semibold">No cases match these filters.</h3>
              <Button variant="outline" onClick={resetFilters}>Clear filters</Button>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((c) => {
                const status = progress.get(c.id)?.status ?? 'unknown'
                return <Link key={c.id} to={`/learn/${setId}/${c.id}`} className="learn-case-card group">
                  <div className="aspect-[4/3] bg-muted/40">
                    <TwistyCube alg="" setupAlg={c.setup ?? ''} setupAnchor="end" stickering={c.stickering ?? stickering} visualization={is2DLL ? 'experimental-2D-LL' : '2D'} />
                  </div>
                  <div className="flex flex-col gap-2 border-t border-border p-4">
                    <div className="flex items-center gap-2">
                      <span className={`size-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} role="img" aria-label={STATUS_LABEL[status]} />
                      <h3 className="truncate text-sm font-semibold group-hover:text-primary">{c.name}</h3>
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{c.algs.length} alg{c.algs.length > 1 ? 's' : ''}</span>
                    </div>
                    <code className="truncate text-xs text-muted-foreground" title={c.algs[0]}>{c.algs[0]}</code>
                    {q && <p className="truncate text-xs text-muted-foreground">{getGroupName(setId, c.group)}</p>}
                  </div>
                </Link>
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
