import { createContext, lazy, memo, Suspense, useCallback, useContext, useId, useMemo, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronDownIcon, GripVerticalIcon, SlidersHorizontalIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import {
  closestCorners,
  DndContext,
  type CollisionDetection,
  type Modifier,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDndContext,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS, getEventCoordinates } from '@dnd-kit/utilities'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { Button } from '@rubik/shared/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@rubik/shared/components/ui/dropdown-menu'
import { useSettings } from '../../store/settings'
import {
  findZone,
  layoutCount,
  MAX_CARDS,
  MAX_ZONE_CARDS,
  MODULE_OPTIONS,
  moduleLabel,
  newCardId,
  TIMER_ZONES,
  ZONE_LABELS,
  type TimerCard,
  type TimerLayout,
  type TimerModule,
  type TimerZone,
} from '../../store/timerModules'
import type { Solve } from '@rubik/shared/lib/types'
import type { EventId } from '@rubik/shared/lib/events'
import { StatsPanel } from './StatsPanel'
import { ModuleEmpty } from './ModuleEmpty'
import './timerModules.css'

const ChartModule = lazy(() => import('./ChartModule').then((m) => ({ default: m.ChartModule })))
const CHART_TYPES: readonly TimerModule[] = ['consistency', 'time-graph', 'time-distribution']
const ZONE_PREFIX = 'zone:'
const DESKTOP_QUERY = '(min-width: 1024px)'

type Widgets = Record<'history' | 'preview', ReactNode>
interface ZoneProps { disabled: boolean; widgets: Widgets; solves?: Solve[]; event?: EventId }
const NO_SOLVES: Solve[] = []

const stopKeys = (e: KeyboardEvent) => e.stopPropagation()
const stopToolbarKeys = (e: KeyboardEvent) => {
  if (e.key === 'Escape') e.preventDefault()
  e.stopPropagation()
}

function subscribeDesktop(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const query = window.matchMedia(DESKTOP_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const isDesktopNow = () => (typeof window === 'undefined' || !window.matchMedia ? true : window.matchMedia(DESKTOP_QUERY).matches)
/** Sidebars only exist on wide screens; below that every card lives in the bottom switcher. */
export const useIsDesktop = () => useSyncExternalStore(subscribeDesktop, isDesktopNow, () => true)

function useLayout() {
  return useSettings(useShallow((s) => ({ layout: s.timerLayout, set: s.set })))
}

/** Global 1-based number of every card (left → bottom → right) so labels stay stable across zones. */
function cardNumbers(layout: TimerLayout) {
  const numbers = new Map<string, number>()
  for (const zone of TIMER_ZONES) for (const card of layout[zone]) numbers.set(card.id, numbers.size + 1)
  return numbers
}

const zoneOf = (layout: TimerLayout, id: string): TimerZone | undefined =>
  id.startsWith(ZONE_PREFIX) ? (id.slice(ZONE_PREFIX.length) as TimerZone) : findZone(layout, id)

function moveCard(layout: TimerLayout, id: string, to: TimerZone, index?: number): TimerLayout {
  const from = findZone(layout, id)
  if (!from || (from !== to && layout[to].length >= MAX_ZONE_CARDS)) return layout
  const card = layout[from].find((c) => c.id === id)!
  const next = { ...layout, [from]: layout[from].filter((c) => c.id !== id) }
  const target = [...next[to]]
  target.splice(index ?? target.length, 0, card)
  return { ...next, [to]: target }
}

/** How far (px) the pointer must travel into another zone before the card switches to it. */
const ZONE_ENTRY_THRESHOLD = 32
/** Where the grip icon sits inside the drag chip, so the chip stays under the cursor. */
const GRIP_OFFSET = { x: 22, y: 20 }

/**
 * Zone membership follows the pointer: the card's own zone accepts it anywhere inside,
 * other zones only once the pointer is ZONE_ENTRY_THRESHOLD px past their edge.
 * Over the timer or in the gaps nothing matches, so the card stays where it is.
 */
const zoneCollision: CollisionDetection = (args) => {
  const pointer = args.pointerCoordinates
  if (!pointer) return closestCorners(args)
  const layout = useSettings.getState().timerLayout
  const own = findZone(layout, String(args.active.id))
  const zone = TIMER_ZONES.find((z) => {
    const rect = args.droppableRects.get(`${ZONE_PREFIX}${z}`)
    if (!rect) return false
    const inset = z === own ? 0 : Math.min(ZONE_ENTRY_THRESHOLD, rect.width / 4, rect.height / 4)
    return pointer.x >= rect.left + inset && pointer.x <= rect.right - inset && pointer.y >= rect.top + inset && pointer.y <= rect.bottom - inset
  })
  if (!zone) return []
  let best: { id: string; distance: number } | undefined
  for (const card of layout[zone]) {
    const rect = args.droppableRects.get(card.id)
    if (!rect) continue
    const distance = Math.hypot(rect.left + rect.width / 2 - pointer.x, rect.top + rect.height / 2 - pointer.y)
    if (!best || distance < best.distance) best = { id: card.id, distance }
  }
  return [{ id: best?.id ?? `${ZONE_PREFIX}${zone}` }]
}

const snapGripToCursor: Modifier = ({ activatorEvent, draggingNodeRect, transform }) => {
  const start = activatorEvent && getEventCoordinates(activatorEvent)
  if (!start || !draggingNodeRect) return transform
  return {
    ...transform,
    x: transform.x + start.x - draggingNodeRect.left - GRIP_OFFSET.x,
    y: transform.y + start.y - draggingNodeRect.top - GRIP_OFFSET.y,
  }
}

const DisabledContext = createContext(false)
const OverZoneContext = createContext<TimerZone | null>(null)

/** Shared drag-and-drop context for the three card zones (left, bottom, right). */
export function TimerLayoutProvider({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  const { layout, set } = useLayout()
  const [activeId, setActiveId] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const [overZone, setOverZone] = useState<TimerZone | null>(null)
  const onDragStart = useCallback((e: DragStartEvent) => setActiveId(String(e.active.id)), [])
  const onDragOver = useCallback(({ active, over }: DragOverEvent) => {
    const current = useSettings.getState().timerLayout
    setOverZone(over ? zoneOf(current, String(over.id)) ?? null : null)
    if (!over) return
    const id = String(active.id)
    const from = findZone(current, id)
    const to = zoneOf(current, String(over.id))
    if (!from || !to || from === to) return
    const overIndex = current[to].findIndex((c) => c.id === over.id)
    const next = moveCard(current, id, to, overIndex < 0 ? undefined : overIndex)
    if (next !== current) set('timerLayout', next)
  }, [set])
  const onDragEnd = useCallback(({ active, over }: DragEndEvent) => {
    setActiveId(null)
    setOverZone(null)
    if (!over) return
    const current = useSettings.getState().timerLayout
    const zone = findZone(current, String(active.id))
    if (!zone || zone !== zoneOf(current, String(over.id))) return
    const from = current[zone].findIndex((c) => c.id === active.id)
    const to = current[zone].findIndex((c) => c.id === over.id)
    if (from < 0 || to < 0 || from === to) return
    set('timerLayout', { ...current, [zone]: arrayMove(current[zone], from, to) })
  }, [set])
  const onDragCancel = useCallback(() => {
    setActiveId(null)
    setOverZone(null)
  }, [])

  const activeCard = activeId ? TIMER_ZONES.flatMap((zone) => layout[zone]).find((c) => c.id === activeId) : undefined

  return (
    <DisabledContext.Provider value={disabled}>
     <OverZoneContext.Provider value={activeId ? overZone : null}>
      <DndContext
        sensors={sensors}
        collisionDetection={zoneCollision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
        accessibility={{ screenReaderInstructions: { draggable: 'To move a card, press Space. Use the arrow keys to move it, Space to drop, Escape to cancel.' } }}
      >
        {children}
        <DragOverlay dropAnimation={null} modifiers={[snapGripToCursor]}>
          {activeCard ? (
            <div className="timer-card-overlay">
              <GripVerticalIcon size={16} aria-hidden="true" />
              {moduleLabel(activeCard.type)}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
     </OverZoneContext.Provider>
    </DisabledContext.Provider>
  )
}

function CardMenu({ card, zone, disabled }: { card: TimerCard; zone: TimerZone; disabled: boolean }) {
  const { layout, set } = useLayout()
  const total = layoutCount(layout)
  const addCard = (type: TimerModule) => {
    const target = layout[zone].length < MAX_ZONE_CARDS ? zone : TIMER_ZONES.find((z) => layout[z].length < MAX_ZONE_CARDS)
    if (!target) return
    const fresh = { id: newCardId(type), type }
    const list = [...layout[target]]
    list.splice(target === zone ? list.findIndex((c) => c.id === card.id) + 1 : list.length, 0, fresh)
    set('timerLayout', { ...layout, [target]: list })
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button
          variant="icon-action"
          size="icon"
          className="navbar-dropdown-trigger timer-card-menu border-border !w-9 !justify-center !p-0"
          aria-label={`${moduleLabel(card.type)} card options`}
          title="Card options"
          onKeyDown={stopKeys}
          onKeyUp={stopKeys}
        >
          <ChevronDownIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onKeyDown={stopKeys} onKeyUp={stopKeys}>
        {TIMER_ZONES.filter((z) => z !== zone).map((z) => (
          <DropdownMenuItem key={z} disabled={layout[z].length >= MAX_ZONE_CARDS} onSelect={() => set('timerLayout', moveCard(layout, card.id, z))}>
            Move to {ZONE_LABELS[z].toLowerCase()}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={total >= MAX_CARDS}>Add card</DropdownMenuSubTrigger>
          <DropdownMenuSubContent onKeyDown={stopKeys} onKeyUp={stopKeys}>
            {MODULE_OPTIONS.map((option) => (
              <DropdownMenuItem key={option.value} onSelect={() => addCard(option.value)}>{option.label}</DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem
          disabled={total <= 1}
          onSelect={() => set('timerLayout', { ...layout, [zone]: layout[zone].filter((c) => c.id !== card.id) })}
        >
          Remove card
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface CardProps extends ZoneProps {
  card: TimerCard
  zone: TimerZone
  number: number
  panelId: string
  slotClass: string
  mobileSelected?: boolean
  sortable: boolean
}

const TimerCardView = memo(function TimerCardView({ card, zone, number, panelId, slotClass, mobileSelected, sortable, disabled, widgets, solves = NO_SOLVES, event = '333' }: CardProps) {
  const { layout, precision, set } = useSettings(useShallow((s) => ({ layout: s.timerLayout, precision: s.precision, set: s.set })))
  const [customize, setCustomize] = useState(false)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: card.id, disabled: disabled || !sortable })
  const type = card.type
  const label = moduleLabel(type)

  const changeType = (value: TimerModule) => {
    set('timerLayout', { ...layout, [zone]: layout[zone].map((c) => (c.id === card.id ? { ...c, type: value } : c)) })
  }

  return (
    <section
      ref={setNodeRef}
      id={panelId}
      data-mobile-selected={mobileSelected === undefined ? undefined : mobileSelected}
      data-dragging={isDragging || undefined}
      className={`timer-module-slot ${slotClass}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-label={`Module ${number}: ${label}`}
    >
      <div className="timer-module-toolbar" onKeyDown={stopToolbarKeys} onKeyUp={stopKeys}>
        {sortable && (
          <button
            ref={setActivatorNodeRef}
            type="button"
            className="icon-action timer-card-grip"
            disabled={disabled}
            title="Drag to move"
            {...attributes}
            aria-label={`Move ${label} card`}
            {...listeners}
          >
            <GripVerticalIcon size={16} aria-hidden="true" />
          </button>
        )}
        {type === 'stats' && (
          <button
            type="button"
            className="icon-action"
            disabled={disabled}
            aria-label="Customize Stats"
            title="Customize Stats"
            onClick={() => setCustomize(true)}
          >
            <SlidersHorizontalIcon size={16} aria-hidden="true" />
          </button>
        )}
        <NavbarDropdown
          label={`Module ${number}`}
          value={type}
          options={[...MODULE_OPTIONS]}
          disabled={disabled}
          onChange={(value) => changeType(value as TimerModule)}
        />
        <CardMenu card={card} zone={zone} disabled={disabled} />
      </div>
      <div
        className={`timer-module-body module-type-${type}${type === 'solves' ? ' cube-desk-solves' : ''}`}
        onKeyDown={stopToolbarKeys}
        onKeyUp={stopKeys}
      >
        {type === 'solves' && widgets.history}
        {type === 'scramble' && <div className="module-scramble-preview">{widgets.preview}</div>}
        {type === 'stats' && (
          <StatsPanel solves={solves} precision={precision} event={event} customize={customize && !disabled} onCustomizeClose={() => setCustomize(false)} />
        )}
        {CHART_TYPES.includes(type) && (solves.length ? (
          <Suspense fallback={<div className="module-chart module-chart-modern" aria-busy="true" />}>
            <ChartModule type={type as 'consistency' | 'time-graph' | 'time-distribution'} solves={solves} precision={precision} />
          </Suspense>
        ) : (
          <ModuleEmpty>{type === 'consistency' ? 'Your last 14 days of practice.' : 'Complete a solve to start exploring your times.'}</ModuleEmpty>
        ))}
      </div>
    </section>
  )
})

function DropHint({ zone, count }: { zone: TimerZone; count: number }) {
  const { active } = useDndContext()
  if (!active) return null
  const own = findZone(useSettings.getState().timerLayout, String(active.id)) === zone
  if (own || count > 0 && count < MAX_ZONE_CARDS) return null
  return <div className="timer-zone-hint" aria-hidden="true">{count >= MAX_ZONE_CARDS ? 'Zone full' : 'Drop here'}</div>
}

/** Left or right sidebar zone. Hidden below 1024px (those cards join the bottom switcher). */
export function TimerSideZone({ zone, hidden, inert, ...props }: ZoneProps & { zone: Exclude<TimerZone, 'bottom'>; hidden?: boolean; inert?: boolean }) {
  const { layout } = useLayout()
  const desktop = useIsDesktop()
  const ctxDisabled = useContext(DisabledContext)
  const { active } = useDndContext()
  const { setNodeRef } = useDroppable({ id: `${ZONE_PREFIX}${zone}`, disabled: !desktop })
  const isOver = useContext(OverZoneContext) === zone
  const id = useId()
  const cards = layout[zone]
  const numbers = useMemo(() => cardNumbers(layout), [layout])
  if (!desktop) return null
  return (
    <aside
      ref={setNodeRef}
      className="cube-desk-zone"
      data-zone={zone}
      data-empty={cards.length === 0 || undefined}
      data-dragging={active ? true : undefined}
      data-over={isOver || undefined}
      aria-label={`${ZONE_LABELS[zone]} cards`}
      hidden={hidden}
      inert={inert}
    >
      <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        {cards.map((card) => (
          <TimerCardView
            key={card.id}
            {...props}
            disabled={props.disabled || ctxDisabled}
            card={card}
            zone={zone}
            number={numbers.get(card.id)!}
            panelId={`${id}-panel-${card.id}`}
            slotClass={`cube-desk-zone-card module-${card.type}`}
            sortable
          />
        ))}
      </SortableContext>
      <DropHint zone={zone} count={cards.length} />
    </aside>
  )
}

/** Bottom zone. On narrow screens it shows every card behind a switcher. */
export const TimerModules = memo(function TimerModules({ disabled, inert, widgets, solves = NO_SOLVES, event = '333' }: ZoneProps & { inert?: boolean }) {
  const { layout } = useLayout()
  const desktop = useIsDesktop()
  const [selected, setSelected] = useState(0)
  const id = useId()
  const numbers = useMemo(() => cardNumbers(layout), [layout])
  const { setNodeRef } = useDroppable({ id: `${ZONE_PREFIX}bottom`, disabled: !desktop })
  const isOver = useContext(OverZoneContext) === 'bottom'
  const { active } = useDndContext()

  const entries = desktop
    ? layout.bottom.map((card) => ({ card, zone: 'bottom' as TimerZone }))
    : TIMER_ZONES.flatMap((zone) => layout[zone].map((card) => ({ card, zone })))
  const current = Math.min(selected, Math.max(entries.length - 1, 0))

  const onSwitcherKey = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (disabled) return
    const last = entries.length - 1
    const next = e.key === 'ArrowRight' ? (current + 1) % entries.length
      : e.key === 'ArrowLeft' ? (current - 1 + entries.length) % entries.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (next === null) return
    e.preventDefault()
    setSelected(next)
    document.getElementById(`${id}-switch-${next}`)?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={setNodeRef}
      className="cube-desk-panels"
      inert={inert}
      data-zone="bottom"
      data-cols={layout.bottom.length}
      data-dragging={active ? true : undefined}
      data-over={isOver || undefined}
      style={{ '--zone-cols': Math.max(layout.bottom.length, 1), '--switch-cols': Math.max(entries.length, 1) } as CSSProperties}
    >
      <div className="timer-module-switcher" role="group" aria-label="Visible module" onKeyDown={onSwitcherKey} onKeyUp={stopKeys}>
        {entries.map(({ card }, index) => (
          <button
            key={card.id}
            id={`${id}-switch-${index}`}
            type="button"
            disabled={disabled}
            aria-pressed={index === current}
            aria-controls={`${id}-panel-${card.id}`}
            onClick={() => setSelected(index)}
          >
            <span>{index + 1}. {moduleLabel(card.type)}</span>
          </button>
        ))}
      </div>
      <SortableContext items={desktop ? layout.bottom.map((c) => c.id) : []} strategy={horizontalListSortingStrategy}>
        {entries.map(({ card, zone }, index) => (
          <TimerCardView
            key={card.id}
            card={card}
            zone={zone}
            number={numbers.get(card.id)!}
            panelId={`${id}-panel-${card.id}`}
            slotClass={`cube-desk-${index === 0 ? 'solves' : index === 1 ? 'stats' : 'preview'}`}
            mobileSelected={index === current}
            sortable={desktop}
            disabled={disabled}
            widgets={widgets}
            solves={solves}
            event={event}
          />
        ))}
      </SortableContext>
      {desktop && <DropHint zone="bottom" count={layout.bottom.length} />}
    </div>
  )
})
