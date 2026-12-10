import { useId, useMemo, useRef, useState } from 'react'
import { CheckIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@rubik/shared/components/ui/button'
import { Input } from '@rubik/shared/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@rubik/shared/components/ui/select'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { Modal } from '@rubik/shared/components/Modal'
import { formatAverage, formatTime } from '@rubik/shared/lib/format'
import type { Solve } from '@rubik/shared/lib/types'
import type { EventId } from '@rubik/shared/lib/events'
import { useSettings } from '../../store/settings'
import { DEFAULT_STATS_BLOCKS, STAT_COLORS, type StatsBlock } from '../../store/timerModules'
import { blockLabel, blockResult } from './moduleStats'
import { AverageDetailModal } from './AverageDetailModal'
import { SolveDetailModal } from './solve-detail-modal'
import './timerModules.css'

const EMPTY_SOLVES: Solve[] = []
const AVERAGE_PRESETS = [3, 5, 10, 12, 25, 50, 100, 250, 500, 1000]
const STAT_TYPES = { single: 'Single', average: 'Rolling average', mean: 'Mean (non-DNF)' }

function StatsBlockEditor({ block, index, canRemove, onUpdate, onRemove }: {
  block: StatsBlock
  index: number
  canRemove: boolean
  onUpdate: (patch: Partial<StatsBlock>) => void
  onRemove: () => void
}) {
  const id = useId()
  const [count, setCount] = useState(String(block.averageCount))
  const [error, setError] = useState(false)
  const committedCount = useRef(block.averageCount)
  const overall = block.statType === 'average' && block.averageCount === 0
  const commitCount = () => {
    const value = Number(count)
    if (!Number.isInteger(value) || value < 3 || value > 10000) {
      setError(true)
      return
    }
    setError(false)
    if (value !== committedCount.current) {
      committedCount.current = value
      onUpdate({ averageCount: value })
    }
  }
  const metric = block.statType === 'average' ? overall ? 'Overall average' : block.averageCount === 3 ? 'mo3' : `ao${block.averageCount}` : STAT_TYPES[block.statType]
  return <section className="module-stat-editor" aria-labelledby={`${id}-heading`}>
    <header className="module-stat-editor-title"><h3 id={`${id}-heading`}>Block {index + 1}</h3><span>{metric}</span></header>
    <div className="module-stat-field">
      <label htmlFor={`${id}-type`}>Stat type</label>
      <Select value={block.statType} onValueChange={(value) => {
        const statType = value as StatsBlock['statType']
        onUpdate({ statType, sortBy: statType === 'mean' || (statType === 'average' && block.averageCount === 0) ? 'current' : statType === 'single' && block.sortBy === 'current' ? 'best' : block.sortBy })
      }}>
        <SelectTrigger id={`${id}-type`} aria-describedby={`${id}-metric-help`}><SelectValue>{STAT_TYPES[block.statType]}</SelectValue></SelectTrigger>
        <SelectContent>{Object.entries(STAT_TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
      <p id={`${id}-metric-help`}>{block.statType === 'mean' ? 'Arithmetic mean of all non-DNF solves, displayed as avg.' : block.statType === 'single' ? 'The fastest or slowest non-DNF solve.' : 'mo3 uses a mean; larger averages use AIR trimming rules.'}</p>
    </div>
    {block.statType === 'average' && <div className="module-stat-field">
      <label className="module-stat-checkbox"><input type="checkbox" checked={overall} onChange={(e) => onUpdate({ averageCount: e.target.checked ? 0 : 5, sortBy: 'current' })} />Overall average</label>
      {overall ? <p>Use every solve in the selected scope.</p> : <>
        <label htmlFor={`${id}-count`}>Number of solves</label>
        <Input id={`${id}-count`} name="averageCount" autoComplete="off" type="number" inputMode="numeric" min={3} max={10000} step={1} value={count} aria-invalid={error} aria-describedby={`${id}-count-help${error ? ` ${id}-count-error` : ''}`} onChange={(e) => { setCount(e.target.value); setError(false) }} onBlur={commitCount} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitCount() } }} />
        <p id={`${id}-count-help`}>Choose 3–10,000 solves.</p>
        {error && <p className="module-stat-error" id={`${id}-count-error`} role="alert">Choose an integer from 3 to 10,000.</p>}
        <div className="module-stat-presets" role="group" aria-label="Average presets">{AVERAGE_PRESETS.map((value) => <Button type="button" variant="outline" key={value} aria-pressed={block.averageCount === value} onClick={() => { setCount(String(value)); setError(false); committedCount.current = value; if (value !== block.averageCount) onUpdate({ averageCount: value }) }}>{value}</Button>)}</div>
      </>}
    </div>}
    {block.statType !== 'mean' && <div className="module-stat-field">
      <label htmlFor={`${id}-result`}>Result</label>
      <Select value={block.sortBy} disabled={overall} onValueChange={(value) => onUpdate({ sortBy: value as StatsBlock['sortBy'] })}>
        <SelectTrigger id={`${id}-result`} aria-describedby={overall ? `${id}-result-help` : undefined}><SelectValue>{block.sortBy === 'current' ? 'Current' : block.sortBy === 'best' ? 'Best' : 'Worst'}</SelectValue></SelectTrigger>
        <SelectContent>{block.statType === 'average' && <SelectItem value="current">Current</SelectItem>}<SelectItem value="best">Best</SelectItem><SelectItem value="worst">Worst</SelectItem></SelectContent>
      </Select>
      {overall && <p id={`${id}-result-help`}>Overall average always uses the current result.</p>}
    </div>}
    <fieldset className="module-stat-field"><legend>Solve scope</legend>
      <div className="module-stat-scope" role="group" aria-label="Solve scope">{[true, false].map((session) => <Button type="button" variant="outline" key={String(session)} aria-pressed={block.session === session} onClick={() => onUpdate({ session })}>{session ? 'Session' : 'All event sessions'}</Button>)}</div>
      <p>{block.session ? 'Only solves in the current session.' : 'Solves from every session for the current event.'}</p>
    </fieldset>
    <fieldset className="module-stat-field"><legend>Value color</legend>
      <div className="module-stat-colors">{(Object.keys(STAT_COLORS) as StatsBlock['color'][]).map((color) => <button type="button" key={color} className="module-stat-swatch" aria-label={`${color === 'text' ? 'Default' : color[0].toUpperCase() + color.slice(1)} value color`} aria-pressed={block.color === color} onClick={() => onUpdate({ color })}>
        <span style={{ background: color === 'text' ? 'var(--timer-ink)' : STAT_COLORS[color] }}>{block.color === color && <CheckIcon aria-hidden="true" />}</span>
      </button>)}</div>
      <p>Applies to the value only. Labels stay neutral.</p>
    </fieldset>
    <footer className="module-stat-editor-footer"><Button type="button" variant="ghost" className="module-stat-remove" disabled={!canRemove} onClick={onRemove}><Trash2Icon aria-hidden="true" />Remove block</Button>{!canRemove && <p>Keep at least one block.</p>}</footer>
  </section>
}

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
    // Sắp xếp một lần ở đây để blockResult không phải sort lại cho từng block
    return db.solves.where('sessionId').anyOf(ids).sortBy('createdAt')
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
        <section className="module-stat-preview-section" aria-label="Stats preview">
          <div className="module-editor-heading"><h3>Preview <span className="module-stat-count">{blocks.length}/16</span></h3><Button type="button" variant="outline" disabled={blocks.length >= 16} onClick={() => { set('statsBlocks', [...blocks, { ...DEFAULT_STATS_BLOCKS[blocks.length % DEFAULT_STATS_BLOCKS.length] }]); setSelected(blocks.length) }}><PlusIcon aria-hidden="true" />Add block</Button></div>
          <div className="cube-stats-grid customize-stats-preview" role="group" aria-label="Select a stats block">{renderCells(true)}</div>
          <p>Select a block to customize it.</p>
          <div className="module-editor-save" role="status">Changes save automatically on this device</div>
        </section>
        <StatsBlockEditor key={`${selectedIndex}-${blocks.length}-${block.statType}-${block.averageCount === 0}`} block={block} index={selectedIndex} canRemove={blocks.length > 1} onUpdate={update} onRemove={() => { set('statsBlocks', blocks.filter((_, i) => i !== selectedIndex)); setSelected(Math.max(0, selectedIndex - 1)) }} />
      </div>
    </Modal>}
  </>
}
