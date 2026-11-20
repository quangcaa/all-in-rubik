import { useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../../db/db'
import { formatDate, formatSolve, formatTime, formatAverage } from '../../lib/format'
import type { Penalty, Solve } from '../../lib/types'
import { rollingAverages } from '../stats/averages'
import { SolveDetailModal } from './solve-detail-modal'
import type { EventId } from '../../lib/events'
import { AverageDetailModal } from './AverageDetailModal'
import { useSettings } from '../../store/settings'
import { confirmDialog } from '../../components/dialogs'
import { resolveAverage, selectAverage } from './averageSelection'

interface Props {
  solves: Solve[]
  times: number[]
  precision: 2 | 3
  event: EventId
}

export function SolveList({ solves, times, precision, event }: Props) {
  const confirmBeforeDelete = useSettings((s) => s.confirmBeforeDelete)
  const [selected, setSelected] = useState<string | null>(null)
  const mo3 = useMemo(() => rollingAverages(times, 3), [times])
  const ao5 = useMemo(() => rollingAverages(times, 5), [times])
  const ao12 = useMemo(() => rollingAverages(times, 12), [times])
  const best = useMemo(() => Math.min(...times.filter((t) => t !== Infinity)), [times])

  const selectedSolve = solves.find((s) => s.id === selected) ?? null
  const selectedIndex = selectedSolve ? solves.indexOf(selectedSolve) : -1

  const [filter, setFilter] = useState<'all' | 'DNF' | '+2' | 'notes'>('all')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'fastest'>('newest')
  const [average, setAverage] = useState<ReturnType<typeof selectAverage>>(null)
  const averageSolves = resolveAverage(solves, average)
  if (average && !averageSolves) setAverage(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const searchButton = useRef<HTMLButtonElement>(null)
  const searchWrapper = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!searchOpen || query.trim()) return
    const handlePointerDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !searchWrapper.current?.contains(e.target) && !searchButton.current?.contains(e.target)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [searchOpen, query])
  const closeSearch = () => {
    setQuery('')
    setSearchOpen(false)
    searchButton.current?.focus()
  }
  const rows = useMemo(() => {
    const text = query.trim()
    const pattern = new RegExp(text.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.'), 'i')
    const indices = solves.map((_, i) => i).filter((i) => {
      const solve = solves[i]
      if (filter !== 'all' && (filter === 'notes' ? !solve.comment : solve.penalty !== filter)) return false
      if (!text) return true
      if (/^#\d+$/.test(text)) return i + 1 === Number(text.slice(1))
      return [String(i + 1), formatSolve(solve, precision), solve.penalty === 'none' ? 'OK' : solve.penalty, solve.scramble, solve.comment ?? '', formatDate(solve.createdAt)].some((value) => pattern.test(value))
    })
    return indices.sort((a, b) => sort === 'oldest' ? a - b : sort === 'fastest' ? times[a] - times[b] || b - a : b - a)
  }, [solves, times, filter, sort, query, precision])
  const visible = rows
  const latest = solves[solves.length - 1]
  const dnfCount = solves.filter((s) => s.penalty === 'DNF').length

  return (
    <div className="solve-browser flex min-h-0 flex-1 flex-col text-sm">
      <div className="solve-summary"><span><strong>{solves.length}</strong> solves</span><span>Best <strong>{formatTime(Number.isFinite(best) ? best : NaN, precision)}</strong></span><span>{dnfCount} DNF</span></div>
      <div className="solve-tools">
        <label className="sr-only" htmlFor="solve-filter">Filter solves</label>
        <select id="solve-filter" value={filter} onChange={(e) => { setFilter(e.target.value as typeof filter) }}>
          <option value="all">All solves</option><option value="DNF">DNF only</option><option value="+2">+2 only</option><option value="notes">With notes</option>
        </select>
        <label className="sr-only" htmlFor="solve-sort">Sort solves</label>
        <select id="solve-sort" value={sort} onChange={(e) => { setSort(e.target.value as typeof sort) }}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="fastest">Fastest first</option>
        </select>
      </div>
      {latest && <div className="solve-quick-edit">
        <button className="solve-latest" onClick={() => setSelected(latest.id)} title="Open latest solve">Latest <strong>{formatSolve(latest, precision)}</strong></button>
        <div role="group" aria-label="Latest solve penalty">{(['none', '+2', 'DNF'] as Penalty[]).map((p) => <button key={p} aria-pressed={latest.penalty === p} onClick={() => setPenalty(latest.id, p)}>{p === 'none' ? 'OK' : p}</button>)}</div>
      </div>}
      {searchOpen && <div ref={searchWrapper} id="solve-search" className="solve-search" role="search" aria-label="Search current session" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeSearch() } }} onKeyUp={(e) => e.stopPropagation()}>
        <label className="sr-only" htmlFor="solve-search-input">Search solves in current session</label>
        <input id="solve-search-input" type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter pattern: 23*, 15.1*, comments, scrambles, date" />
      </div>}
      <div className="solve-table-scroll">
        <table className="solve-table">
          <thead><tr><th scope="col"><button ref={searchButton} type="button" className="solve-search-toggle" aria-label="Search solves" aria-expanded={searchOpen} aria-controls={searchOpen ? 'solve-search' : undefined} onClick={() => { if (searchOpen) closeSearch(); else setSearchOpen(true) }} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}><svg className="solve-number-icon" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg></button><span className="sr-only">Solve number</span></th><th scope="col">Time</th><th scope="col">mo3</th><th scope="col">ao5</th><th scope="col">ao12</th></tr></thead>
          <tbody>{visible.map((i) => {
            const s = solves[i]
            const isBest = Number.isFinite(times[i]) && times[i] === best
            return <tr key={s.id} className={i === solves.length - 1 ? 'solve-row-latest' : ''}>
              <td className="solve-index"><span className="solve-index-number">{i + 1}</span>{s.comment && <span className="solve-note-marker" title={s.comment} aria-label="Has notes">*</span>}<button type="button" className="solve-delete" aria-label={`Delete solve ${i + 1}`} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} onClick={async () => { if (!confirmBeforeDelete || await confirmDialog('Delete this solve? This cannot be undone.')) await db.solves.delete(s.id) }}><svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="m2 2 12 12M14 2 2 14" /></svg></button></td>
              <td><button onClick={() => setSelected(s.id)} className={isBest ? 'solve-pb' : ''} aria-label={`Open solve ${i + 1}: ${formatSolve(s, precision)}${isBest ? ', session best' : ''}`}>
                {formatSolve(s, precision)}{isBest && <span className="solve-pb-label">PB</span>}
              </button></td>
              {[{ n: 3, value: mo3[i] }, { n: 5, value: ao5[i] }, { n: 12, value: ao12[i] }].map(({ n, value }) => <td className="cube-solve-average" key={n}><button disabled={Number.isNaN(value)} onClick={() => setAverage(selectAverage(solves, i, n))} aria-label={`View ${n === 3 ? 'mo3' : `ao${n}`} ending at solve ${i + 1}: ${formatAverage(value, precision)}`}>{formatAverage(value, precision)}</button></td>)}
            </tr>
          })}</tbody>
        </table>
        {rows.length === 0 && <div className="solve-empty"><strong>{query.trim() ? 'No solves match your search' : solves.length ? 'No matching solves' : 'Your first solve starts here'}</strong><p>{query.trim() ? 'Try a different search or filter in this session.' : solves.length ? 'Try a different filter to see more results.' : 'Hold Space to start. Every result is saved here.'}</p>{(solves.length > 0 || query.trim()) && <button onClick={() => { setFilter('all'); setQuery('') }}>Show all solves</button>}</div>}
      </div>
      {averageSolves && <AverageDetailModal title={`${averageSolves.length === 3 ? 'mo3' : `ao${averageSolves.length}`} · #${solves.indexOf(averageSolves[0]) + 1}–#${solves.indexOf(averageSolves.at(-1)!) + 1}`} solves={averageSolves} precision={precision} onClose={() => setAverage(null)} />}
      {selectedSolve && (
        <SolveDetailModal
          key={selectedSolve.id}
          solve={selectedSolve}
          index={selectedIndex}
          precision={precision}
          event={event}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

export function setPenalty(id: string, penalty: Penalty) {
  return db.solves.update(id, { penalty })
}
