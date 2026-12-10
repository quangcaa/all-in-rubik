import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { db } from '../../db/db'
import { useId } from 'react'
import { confirmDialog } from '@rubik/shared/components/dialogs'
import { useSettings } from '../../store/settings'
import { formatDate, formatSolve, formatAverage } from '@rubik/shared/lib/format'
import type { Penalty, Solve } from '@rubik/shared/lib/types'
import { rollingAverages } from '../stats/averages'
import { SolveDetailModal } from './solve-detail-modal'
import type { EventId } from '@rubik/shared/lib/events'
import { AverageDetailModal } from './AverageDetailModal'
import { resolveAverage, selectAverage } from './averageSelection'

interface Props {
  solves: Solve[]
  times: number[]
  precision: 2 | 3
  event: EventId
}

export function SolveList({ solves, times, precision, event }: Props) {
  const id = useId()
  const confirmBeforeDelete = useSettings((s) => s.confirmBeforeDelete)
  const [selected, setSelected] = useState<string | null>(null)
  const mo3 = useMemo(() => rollingAverages(times, 3), [times])
  const ao5 = useMemo(() => rollingAverages(times, 5), [times])
  const ao12 = useMemo(() => rollingAverages(times, 12), [times])
  const best = useMemo(() => {
    let min = Infinity
    for (const t of times) if (t < min) min = t
    return min
  }, [times])

  const selectedSolve = solves.find((s) => s.id === selected) ?? null
  const selectedIndex = selectedSolve ? solves.indexOf(selectedSolve) : -1

  const [average, setAverage] = useState<ReturnType<typeof selectAverage>>(null)
  const averageSolves = resolveAverage(solves, average)
  if (average && !averageSolves) setAverage(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const searchButton = useRef<HTMLButtonElement>(null)
  const searchWrapper = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus({ preventScroll: true })
  }, [searchOpen])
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
      if (!text) return true
      if (/^#\d+$/.test(text)) return i + 1 === Number(text.slice(1))
      return [String(i + 1), formatSolve(solve, precision), solve.penalty === 'none' ? 'OK' : solve.penalty, solve.scramble, solve.comment ?? '', formatDate(solve.createdAt)].some((value) => pattern.test(value))
    })
    return indices.reverse()
  }, [solves, query, precision])

  return (
    <div className="solve-browser flex min-h-0 flex-1 flex-col text-sm">
      <div ref={searchWrapper} id={`${id}-search`} className="solve-search" data-open={searchOpen} inert={!searchOpen} aria-hidden={!searchOpen} role="search" aria-label="Search current session" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeSearch() } }} onKeyUp={(e) => e.stopPropagation()}>
        <div className="solve-search-inner">
          <label className="sr-only" htmlFor={`${id}-search-input`}>Search solves in current session</label>
          <input ref={searchInput} id={`${id}-search-input`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter pattern: 23*, 15.1*, comments, scrambles, date" />
        </div>
      </div>
      <div ref={scrollRef} className="solve-table-scroll">
        <table className="solve-table">
          <thead><tr><th scope="col"><button ref={searchButton} type="button" className="solve-search-toggle icon-action" aria-label="Search solves" aria-expanded={searchOpen} aria-controls={`${id}-search`} onClick={() => { if (searchOpen) closeSearch(); else setSearchOpen(true) }} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}><svg className="solve-search-icon" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg></button></th><th scope="col">Time</th><th scope="col">mo3</th><th scope="col">ao5</th><th scope="col">ao12</th></tr></thead>
          <tbody>{rows.length > VIRTUALIZE_AFTER
            ? <VirtualRows rows={rows} keyOf={(i) => solves[i].id} scrollRef={scrollRef} renderRow={renderRow} />
            : rows.map((i) => renderRow(i))}</tbody>
        </table>
        {rows.length === 0 && <div className="solve-empty"><strong>{query.trim() ? 'No solves match your search' : 'No solves yet'}</strong>{query.trim() && <button onClick={closeSearch}>Clear search</button>}</div>}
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

  function renderRow(i: number, measure?: (el: HTMLTableRowElement | null) => void, virtualIndex?: number) {
            const s = solves[i]
            const isBest = Number.isFinite(times[i]) && times[i] === best
            return <tr key={s.id} ref={measure} data-index={virtualIndex} className={i === solves.length - 1 ? 'solve-row-latest' : ''}>
              <td className="solve-index"><span className="solve-index-number">{i + 1}</span>{s.comment && <span className="solve-note-marker" title={s.comment} aria-label="Has notes">*</span>}<button type="button" className="solve-delete icon-action icon-action-danger" aria-label={`Delete solve ${i + 1}`} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} onClick={async () => { if (!confirmBeforeDelete || await confirmDialog('Delete this solve? This cannot be undone.')) await db.solves.delete(s.id) }}><svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="m2 2 12 12M14 2 2 14" /></svg></button></td>
              <td className="solve-time"><button onClick={() => setSelected(s.id)} className={`solve-time-value${isBest ? ' solve-pb' : ''}`} aria-label={`Open solve ${i + 1}: ${formatSolve(s, precision)}${isBest ? ', session best' : ''}`}>
                {formatSolve(s, precision)}
              </button></td>
              {[{ n: 3, value: mo3[i] }, { n: 5, value: ao5[i] }, { n: 12, value: ao12[i] }].map(({ n, value }) => <td className="cube-solve-average" key={n}><button disabled={Number.isNaN(value)} onClick={() => setAverage(selectAverage(solves, i, n))} aria-label={`View ${n === 3 ? 'mo3' : `ao${n}`} ending at solve ${i + 1}: ${formatAverage(value, precision)}`}>{formatAverage(value, precision)}</button></td>)}
            </tr>
  }
}

// Session ngắn render thẳng; chỉ virtualize khi danh sách đủ dài để DOM trở thành chi phí thật
const VIRTUALIZE_AFTER = 100

function VirtualRows({ rows, keyOf, scrollRef, renderRow }: {
  rows: number[]
  keyOf: (i: number) => string
  scrollRef: RefObject<HTMLDivElement | null>
  renderRow: (i: number, measure: (el: HTMLTableRowElement | null) => void, virtualIndex: number) => ReactNode
}) {
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 41,
    getItemKey: (index) => keyOf(rows[index]),
    overscan: 12,
    // Frame đầu chưa đo được khung cuộn; vẫn render đủ hàng cho một màn hình
    initialRect: { width: 0, height: 800 },
  })
  const items = virtualizer.getVirtualItems()
  const top = items[0]?.start ?? 0
  const bottom = virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0)
  return <>
    {top > 0 && <tr aria-hidden="true" style={{ height: top }} />}
    {items.map((item) => renderRow(rows[item.index], virtualizer.measureElement, item.index))}
    {bottom > 0 && <tr aria-hidden="true" style={{ height: bottom }} />}
  </>
}

export function setPenalty(id: string, penalty: Penalty) {
  return db.solves.update(id, { penalty })
}
