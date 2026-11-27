import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { Modal } from '../../components/Modal'
import { formatAverage, formatTime } from '../../lib/format'
import type { Solve } from '../../lib/types'
import type { EventId } from '../../lib/events'
import { useSettings } from '../../store/settings'
import { DEFAULT_STATS_BLOCKS, STAT_COLORS, type StatsBlock } from '../../store/timerModules'
import { blockLabel, blockResult } from './moduleStats'
import { AverageDetailModal } from './AverageDetailModal'
import { SolveDetailModal } from './solve-detail-modal'
import './timerModules.css'

const EMPTY_SOLVES: Solve[] = []

interface Props {
  solves: Solve[]
  times: number[]
  averages: number[]
  precision: 2 | 3
  event?: EventId
  customize?: boolean
  onCustomizeClose?: () => void
}

export function StatsPanel({ solves, precision, event = '333', customize = false, onCustomizeClose = () => {} }: Props) {
  const blocks = useSettings((s) => s.statsBlocks)
  const set = useSettings((s) => s.set)
  const [selected, setSelected] = useState(0)
  const [detail, setDetail] = useState<{ title: string; ids: string[]; session: boolean } | null>(null)
  const needsEvent = blocks.some((block) => !block.session)
  const eventSolves = useLiveQuery(async () => {
    if (!needsEvent) return []
    const sessions = await db.sessions.toArray()
    const ids = sessions.filter((session) => session.event === event).map((session) => session.id)
    return db.solves.where('sessionId').anyOf(ids).toArray()
  }, [event, needsEvent])
  const loadingEvent = needsEvent && eventSolves === undefined
  const results = useMemo(() => blocks.map((block) => blockResult(block.session ? solves : eventSolves ?? EMPTY_SOLVES, block)), [blocks, solves, eventSolves])
  const valueLabel = (index: number) => !blocks[index].session && loadingEvent ? '…' : Number.isNaN(results[index].value) ? '—' : (blocks[index].statType === 'single' ? formatTime : formatAverage)(results[index].value, precision)
  const selectedIndex = Math.min(selected, blocks.length - 1)
  const block = blocks[selectedIndex]
  const update = (patch: Partial<StatsBlock>) => set('statsBlocks', blocks.map((current, i) => i === selectedIndex ? { ...current, ...patch } : current))
  const detailSource = detail?.session ? solves : eventSolves ?? EMPTY_SOLVES
  const detailSolves = detail?.ids.map((id) => detailSource.find((solve) => solve.id === id)).filter((solve): solve is Solve => !!solve) ?? []
  const validDetail = detail && detailSolves.length === detail.ids.length
  const featuredIndex = blocks.length > 1 ? blocks.findIndex((item) => item.statType === 'single' && item.sortBy === 'best') : -1
  const renderIndexes: number[] = []
  const averageGroups = new Map<string, number[]>()
  blocks.forEach((item, i) => {
    if (item.statType !== 'average' || item.averageCount === 0) {
      renderIndexes.push(i)
      return
    }
    const key = `${item.averageCount}:${item.session}`
    const group = averageGroups.get(key) ?? []
    group.push(i)
    averageGroups.set(key, group)
  })
  for (const group of averageGroups.values()) {
    group.sort((a, b) => ['current', 'best', 'worst'].indexOf(blocks[a].sortBy) - ['current', 'best', 'worst'].indexOf(blocks[b].sortBy))
    renderIndexes.push(...group)
  }
  const renderCells = (preview = false) => renderIndexes.map((i) => {
    const item = blocks[i]
    const missing = Number.isNaN(results[i].value) || (!item.session && loadingEvent)
    const label = item.statType === 'single' ? item.sortBy === 'best' ? 'pb' : 'worst' : item.statType === 'mean' ? 'avg' : item.averageCount === 0 ? 'avg' : `${item.averageCount === 3 ? 'mo3' : `ao${item.averageCount}`}${item.sortBy === 'best' ? ' pb' : item.sortBy === 'worst' ? ' worst' : ''}`
    return <button key={i} type="button" className="cube-stat-cell" data-featured={i === featuredIndex ? true : undefined} data-state={missing ? 'missing' : 'ready'}
      aria-pressed={preview ? selectedIndex === i : undefined}
      aria-label={preview ? `Block ${i + 1}: ${blockLabel(item)}` : blockLabel(item)}
      disabled={!preview && (missing || !results[i].solves.length || item.statType === 'mean')}
      onClick={() => preview ? setSelected(i) : setDetail({ title: blockLabel(item), ids: results[i].solves.map((solve) => solve.id), session: item.session })}>
      <span className="cube-stat-label">{label}{!item.session && ' · event'}</span>
      <span className="cube-stat-value" style={missing || item.color === 'text' ? undefined : { color: STAT_COLORS[item.color] }}>{valueLabel(i)}</span>
    </button>
  })
  return <>
    <div className="module-stats-grid" role="group" aria-label="Session statistics" aria-busy={loadingEvent}>
      {renderCells()}
    </div>
    {validDetail && detailSolves.length === 1 && <SolveDetailModal key={detailSolves[0].id} solve={detailSolves[0]} index={detailSource.indexOf(detailSolves[0])} precision={precision} event={event} onClose={() => setDetail(null)} />}
    {validDetail && detailSolves.length > 1 && <AverageDetailModal title={detail.title} solves={detailSolves} precision={precision} onClose={() => setDetail(null)} />}
    {customize && <Modal open title="Customize Stats" wide onClose={onCustomizeClose}>
      <div className="customize-stats" onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation() }} onKeyUp={(e) => e.stopPropagation()}>
        <section>
          <div className="module-editor-heading"><strong>Your stats layout · {blocks.length} / 16</strong><button type="button" className="btn-ghost" disabled={blocks.length >= 16} onClick={() => { set('statsBlocks', [...blocks, { ...DEFAULT_STATS_BLOCKS[blocks.length % DEFAULT_STATS_BLOCKS.length] }]); setSelected(blocks.length) }}>Add block</button></div>
          <div className="cube-stats-grid customize-stats-preview">{renderCells(true)}</div>
          <p>Select a block to edit its value and color. Changes save automatically.</p>
          <div className="module-editor-save" role="status">Saved to this device</div>
        </section>
        <section className="module-stat-editor">
          <h3>Editing block {selectedIndex + 1}</h3>
          <label>Stat type<select value={block.statType} onChange={(e) => { const statType = e.target.value as StatsBlock['statType']; update({ statType, sortBy: statType === 'single' && block.sortBy === 'current' ? 'best' : statType === 'mean' ? 'current' : block.sortBy }) }}><option value="single">Single</option><option value="average">Average</option><option value="mean">Mean (non-DNF)</option></select></label>
          {block.statType === 'average' && <>
            <label className="module-checkbox"><input type="checkbox" checked={block.averageCount === 0} onChange={(e) => update({ averageCount: e.target.checked ? 0 : 5, sortBy: 'current' })} />Overall average</label>
            {!!block.averageCount && <><label>Number of solves (3–10,000)<input key={`${selectedIndex}-${block.averageCount}`} type="number" min="3" max="10000" defaultValue={block.averageCount} onBlur={(e) => { const count = Number(e.target.value); if (Number.isInteger(count) && count >= 3 && count <= 10000) { e.target.setCustomValidity(''); update({ averageCount: count }) } else { e.target.setCustomValidity('Choose an integer from 3 to 10,000.'); e.target.reportValidity() } }} onInput={(e) => e.currentTarget.setCustomValidity('')} /></label>
              <div className="module-stat-presets">{[3, 5, 10, 12, 25, 50, 100, 250, 500, 1000].map((count) => <button type="button" className="btn-ghost" key={count} aria-pressed={block.averageCount === count} onClick={() => update({ averageCount: count })}>{count}</button>)}</div></>}
          </>}
          {block.statType !== 'mean' && <label>Stat result<select value={block.sortBy} onChange={(e) => update({ sortBy: e.target.value as StatsBlock['sortBy'] })} disabled={block.statType === 'average' && block.averageCount === 0}>
            {block.statType === 'average' && <option value="current">Current</option>}<option value="best">Best</option><option value="worst">Worst</option>
          </select></label>}
          <label className="module-checkbox"><input type="checkbox" checked={block.session} onChange={(e) => update({ session: e.target.checked })} />Session solves only</label>
          <p>When unchecked: all sessions for the current event. Mean excludes DNF; averages use AIR trimming rules.</p>
          <label>Stat color<select value={block.color} onChange={(e) => update({ color: e.target.value as StatsBlock['color'] })}>{Object.keys(STAT_COLORS).map((color) => <option key={color} value={color}>{color}</option>)}</select></label>
          <button type="button" className="btn-ghost" disabled={blocks.length <= 1} onClick={() => { set('statsBlocks', blocks.filter((_, i) => i !== selectedIndex)); setSelected(Math.max(0, selectedIndex - 1)) }}>Remove block</button>
        </section>
      </div>
    </Modal>}
  </>
}
