import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { TwistyCube } from '../../../components/cube/TwistyCube'
import {
  ALG_SETS,
  casesOfSet,
  getGroupName,
  groupsOfSet,
  isAlgSetId,
  stickeringOfSet,
  type AlgCase,
} from '../../../data/algs'
import type { AlgSetId, LearnStatus } from '../../../lib/types'
import { LearnNav } from '../LearnNav'
import { STATUS_DOT, useAlgProgressMap } from '../shared'

const SET_STYLE: Record<AlgSetId, { text: string; soft: string; bar: string }> = {
  f2l: { text: 'text-emerald-600 dark:text-emerald-400', soft: 'bg-emerald-50 dark:bg-emerald-500/10', bar: 'bg-emerald-500' },
  oll: { text: 'text-sky-600 dark:text-sky-400', soft: 'bg-sky-50 dark:bg-sky-500/10', bar: 'bg-sky-500' },
  pll: { text: 'text-violet-600 dark:text-violet-400', soft: 'bg-violet-50 dark:bg-violet-500/10', bar: 'bg-violet-500' },
}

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

  // Reset to defaults when switching sets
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
  const style = SET_STYLE[setId]

  const learned = cases.filter((c) => progress.get(c.id)?.status === 'learned').length
  const totalPct = cases.length ? Math.round((learned / cases.length) * 100) : 0
  const learnedInGroup = (groupId: string) =>
    cases.filter((c) => c.group === groupId && progress.get(c.id)?.status === 'learned').length

  // Default to the first group that still has unlearned cases
  const defaultGroup =
    groups.find((g) => cases.some((c) => c.group === g.id && progress.get(c.id)?.status !== 'learned'))?.id ??
    groups[0]?.id ??
    ''
  const activeGroup = group ?? defaultGroup
  const activeGroupInfo = groups.find((g) => g.id === activeGroup)

  const q = query.trim().toLowerCase()
  const matches = (c: AlgCase) =>
    !q || `${c.name} ${c.algs.join(' ')} ${getGroupName(setId, c.group)}`.toLowerCase().includes(q)

  const visible = cases
    .filter((c) => (q ? true : c.group === activeGroup))
    .filter(matches)
    .filter((c) => statusFilter === 'all' || (progress.get(c.id)?.status ?? 'unknown') === statusFilter)

  const filtersActive = q.length > 0 || statusFilter !== 'all'
  const resetFilters = () => {
    setQuery('')
    setStatusFilter('all')
  }

  return (
    <div className="mx-auto max-w-6xl p-4">
      <LearnNav />

      <div className="mt-5 space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className={`rounded-md px-2 py-0.5 text-xs font-bold tracking-wide ${style.soft} ${style.text}`}>
                {info.shortName}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">{cases.length} cases</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight">{info.name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{info.description}</p>
          </div>
          <div className="flex items-end gap-3">
            <div className="text-right">
              <div className="text-sm text-slate-500 dark:text-slate-400">
                <span className="metric font-semibold text-slate-900 dark:text-slate-100">{learned}</span>/{cases.length}{' '}
                learned
              </div>
              <div className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${totalPct}%` }} />
              </div>
            </div>
            <Link to="/trainer" className="btn-subtle">
              Trainer
            </Link>
          </div>
        </header>

        <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
          <aside className="panel p-2">
            {/* Mobile: compact group picker */}
            <select
              className="select w-full lg:hidden"
              value={activeGroup}
              onChange={(e) => setGroup(e.target.value)}
              aria-label="Algorithm group"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({learnedInGroup(g.id)}/{cases.filter((c) => c.group === g.id).length})
                </option>
              ))}
            </select>

            <div className="hidden lg:block">
              <div className="eyebrow px-2 py-2">Groups</div>
              <div className="max-h-[calc(100vh-14rem)] space-y-0.5 overflow-y-auto">
                {groups.map((g) => {
                  const groupCases = cases.filter((c) => c.group === g.id)
                  const groupLearned = learnedInGroup(g.id)
                  const pct = groupCases.length ? Math.round((groupLearned / groupCases.length) * 100) : 0
                  const isActive = g.id === activeGroup && !q
                  return (
                    <button
                      key={g.id}
                      onClick={() => {
                        setGroup(g.id)
                        setQuery('')
                      }}
                      className={`w-full rounded-lg px-2 py-1.5 text-left transition-colors ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">{g.name}</span>
                        <span className="metric shrink-0 text-2xs text-slate-400 dark:text-slate-500">
                          {groupLearned}/{groupCases.length}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>

          <section className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:max-w-xs">
                <input
                  className="input w-full pl-8!"
                  placeholder="Search cases or algorithms"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search cases"
                />
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                    <circle cx="11" cy="11" r="6.5" />
                    <path d="m16 16 4 4" />
                  </svg>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {STATUS_FILTERS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setStatusFilter(f.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      statusFilter === f.value
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {filtersActive && (
                <button className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400" onClick={resetFilters}>
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">
                  {q ? `Results for “${query.trim()}”` : (activeGroupInfo?.name ?? 'Cases')}
                </h2>
                {!q && activeGroupInfo?.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activeGroupInfo.description}</p>
                )}
              </div>
              <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">{visible.length} shown</span>
            </div>

            {visible.length === 0 ? (
              <div className="panel flex flex-col items-center gap-2 py-14 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">No cases match these filters.</p>
                <button className="btn-subtle" onClick={resetFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((c) => {
                  const p = progress.get(c.id)
                  return (
                    <Link
                      key={c.id}
                      to={`/learn/${setId}/${c.id}`}
                      className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60"
                    >
                      <div className="aspect-square w-full bg-slate-50 dark:bg-slate-950">
                        <TwistyCube
                          alg=""
                          setupAlg={c.setup ?? ''}
                          setupAnchor="end"
                          stickering={c.stickering ?? stickering}
                          visualization={is2DLL ? 'experimental-2D-LL' : '2D'}
                        />
                      </div>
                      <div className="space-y-1 border-t border-slate-100 p-2.5 dark:border-slate-800">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[p?.status ?? 'unknown']}`} />
                          <span className="truncate text-sm font-medium group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                            {c.name}
                          </span>
                          <span className="ml-auto shrink-0 text-2xs text-slate-400 dark:text-slate-500">
                            {c.algs.length} alg{c.algs.length > 1 ? 's' : ''}
                          </span>
                        </div>
                        <div
                          className="truncate font-mono text-2xs text-slate-500 dark:text-slate-400"
                          title={c.algs[0]}
                        >
                          {c.algs[0]}
                        </div>
                        {q && (
                          <div className="truncate text-2xs text-slate-400 dark:text-slate-500">
                            {getGroupName(setId, c.group)}
                          </div>
                        )}
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
