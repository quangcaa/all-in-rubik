import { lazy, memo, Suspense, useId, useState, type ReactNode } from 'react'
import { SlidersHorizontalIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { useSettings } from '../../store/settings'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import type { Solve } from '@rubik/shared/lib/types'
import type { EventId } from '@rubik/shared/lib/events'
import { StatsPanel } from './StatsPanel'
import { ModuleEmpty } from './ModuleEmpty'
import './timerModules.css'

// recharts nặng (~110 KB gzip): chỉ tải khi người dùng chọn module biểu đồ
const ChartModule = lazy(() => import('./ChartModule').then((m) => ({ default: m.ChartModule })))

const CHART_TYPES: readonly TimerModule[] = ['consistency', 'time-graph', 'time-distribution']

interface ModulesProps {
  disabled: boolean
  widgets: Record<'history' | 'preview', ReactNode>
  solves?: Solve[]
  event?: EventId
}

const NO_SOLVES: Solve[] = []

export const TimerModules = memo(function TimerModules({ disabled, widgets, solves = NO_SOLVES, event = '333' }: ModulesProps) {
  const settings = useSettings(useShallow((s) => ({ timerModules: s.timerModules, precision: s.precision, set: s.set })))
  const [customizeSlot, setCustomizeSlot] = useState<number | null>(null)
  const [selectedSlot, setSelectedSlot] = useState(0)
  const id = useId()
  return <>
    <div className="timer-module-switcher" role="group" aria-label="Visible module" onKeyDown={(e) => {
      e.stopPropagation()
      if (disabled) return
      const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!direction && e.key !== 'Home' && e.key !== 'End') return
      e.preventDefault()
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? 2 : (selectedSlot + direction + 3) % 3
      setSelectedSlot(next)
      document.getElementById(`${id}-switch-${next}`)?.focus({ preventScroll: true })
    }} onKeyUp={(e) => e.stopPropagation()}>
      {settings.timerModules.map((type, slot) => <button key={slot} id={`${id}-switch-${slot}`} type="button" disabled={disabled} aria-pressed={selectedSlot === slot} aria-controls={`${id}-panel-${slot}`} onClick={() => setSelectedSlot(slot)}>
        <span>{slot + 1}. {MODULE_OPTIONS.find((option) => option.value === type)?.label}</span>
      </button>)}
    </div>
    {settings.timerModules.map((type, slot) => <section key={slot} id={`${id}-panel-${slot}`} data-mobile-selected={selectedSlot === slot} className={`timer-module-slot cube-desk-${slot === 0 ? 'solves' : slot === 1 ? 'stats' : 'preview'}`} aria-label={`Module ${slot + 1}: ${MODULE_OPTIONS.find((option) => option.value === type)?.label}`}>
    <div className="timer-module-toolbar" onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); e.stopPropagation() }} onKeyUp={(e) => e.stopPropagation()}>
      {type === 'stats' && <button type="button" className="icon-action" disabled={disabled} aria-label="Customize Stats" title="Customize Stats" onClick={() => setCustomizeSlot(slot)}><SlidersHorizontalIcon size={16} aria-hidden="true" /></button>}
      <NavbarDropdown label={`Module ${slot + 1}`} value={type} options={[...MODULE_OPTIONS]} disabled={disabled} onChange={(value) => settings.set('timerModules', settings.timerModules.map((current, i) => i === slot ? value as TimerModule : current))} />
    </div>
    <div className={`timer-module-body module-type-${type}${type === 'solves' ? ' cube-desk-solves' : ''}`} onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); e.stopPropagation() }} onKeyUp={(e) => e.stopPropagation()}>
      {type === 'solves' && widgets.history}
      {type === 'scramble' && <div className="module-scramble-preview">{widgets.preview}</div>}
      {type === 'stats' && <StatsPanel solves={solves} precision={settings.precision} event={event} customize={customizeSlot === slot && !disabled} onCustomizeClose={() => setCustomizeSlot(null)} />}
      {CHART_TYPES.includes(type) && (solves.length
        ? <Suspense fallback={<div className="module-chart module-chart-modern" aria-busy="true" />}><ChartModule type={type} solves={solves} precision={settings.precision} /></Suspense>
        : <ModuleEmpty>{type === 'consistency' ? 'Your last 14 days of practice.' : 'Complete a solve to start exploring your times.'}</ModuleEmpty>)}
    </div>
  </section>)}</>
})
