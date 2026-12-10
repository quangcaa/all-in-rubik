import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRightIcon, ChevronDownIcon as ScrollDownIcon, ChevronUpIcon, MergeIcon, PencilIcon, PlusIcon, SplitIcon, Trash2Icon } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { changeSessionEvent, createSession, db, deleteSession, solvesOfSession, updateSessionSolves } from '../../db/db'
import { effectiveTime, formatDate, formatTime } from '@rubik/shared/lib/format'
import { useSettings } from '../../store/settings'
import { CUBEDESK_EVENTS, eventInfo, type EventId } from '@rubik/shared/lib/events'
import type { Session } from '@rubik/shared/lib/types'
import { useArrowScroll } from '@rubik/shared/lib/useArrowScroll'
import { Modal } from '@rubik/shared/components/Modal'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { ChevronDownIcon } from '@rubik/shared/components/layout/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'

interface Props {
  sessions: Session[]
  session: Session | null
  onSelect: (id: string) => void
}

type SolveAction = 'move' | 'split' | 'merge'
type Action = 'create' | 'rename' | 'clear' | 'delete' | 'up' | 'down' | SolveAction

function SessionMenuViewport({ children }: { children: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const { start: startScrolling, stop: stopScrolling, step } = useArrowScroll(() => viewportRef.current)
  const [canScroll, setCanScroll] = useState({ up: false, down: false })

  const updateScroll = () => {
    const viewport = viewportRef.current
    if (!viewport) return
    const up = viewport.scrollTop > 0
    const down = viewport.scrollTop < viewport.scrollHeight - viewport.clientHeight - 1
    setCanScroll((previous) => previous.up === up && previous.down === down ? previous : { up, down })
  }

  useEffect(() => {
    const observer = new ResizeObserver(updateScroll)
    observer.observe(viewportRef.current!)
    observer.observe(contentRef.current!)
    updateScroll()
    return () => observer.disconnect()
  }, [])

  const scrollButton = (direction: -1 | 1) => (
    <button type="button" tabIndex={-1} aria-label={direction === -1 ? 'Scroll up' : 'Scroll down'}
      className="icon-action z-10 flex shrink-0 cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') startScrolling(direction) }}
      onPointerLeave={stopScrolling} onPointerUp={stopScrolling} onPointerCancel={stopScrolling}
      onPointerDown={(event) => { event.preventDefault(); startScrolling(direction) }}
      onClick={(event) => { if (event.detail === 0) { step(direction * 12); updateScroll() } }}>
      {direction === -1 ? <ChevronUpIcon /> : <ScrollDownIcon />}
    </button>
  )

  return <>
    {canScroll.up && scrollButton(-1)}
    <div ref={viewportRef} data-slot="session-menu-viewport"
      className="min-h-0 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onScroll={updateScroll}
      onFocusCapture={(event) => event.target.scrollIntoView({ block: 'nearest' })}>
      <div ref={contentRef}>{children}</div>
    </div>
    {canScroll.down && scrollButton(1)}
  </>
}

const SOLVE_ACTION_LABELS = { move: 'Move solves', split: 'Split session', merge: 'Merge session' }
const SOLVES_PER_PAGE = 30

function SessionSolveDialog({ action, source, sessions, open, onClose, onExited, onMerged }: {
  action: SolveAction; source: Session; sessions: Session[]; open: boolean
  onClose: () => void; onExited: () => void; onMerged: (id: string) => void
}) {
  const precision = useSettings((state) => state.precision)
  const solves = useLiveQuery(async () => (await solvesOfSession(source.id)).reverse(), [source.id])
  const [destinationId, setDestinationId] = useState('')
  const [name, setName] = useState('')
  const [selected, setSelected] = useState(() => new Set<string>())
  const [confirmed, setConfirmed] = useState(false)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const destinations = sessions.filter((session) => session.id !== source.id && session.event === source.event)
  const destination = destinations.find((session) => session.id === destinationId)
  const pageCount = Math.max(1, Math.ceil((solves?.length ?? 0) / SOLVES_PER_PAGE))
  const currentPage = Math.min(page, pageCount - 1)
  const shown = solves?.slice(currentPage * SOLVES_PER_PAGE, (currentPage + 1) * SOLVES_PER_PAGE) ?? []
  const ready = !!solves && (action === 'merge' ? !!destination && confirmed
    : selected.size > 0 && (action === 'split' ? !!name.trim() && selected.size < solves.length : !!destination))

  async function submit() {
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      const solveIds = [...selected]
      const result = await updateSessionSolves(source.id, action === 'move' ? { kind: action, destinationId, solveIds }
        : action === 'split' ? { kind: action, name, solveIds } : { kind: action, destinationId, confirmed: true })
      if (action === 'merge' && useSettings.getState().currentSessionId === source.id) onMerged(result.id)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save changes. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <Modal open={open} title={SOLVE_ACTION_LABELS[action]} closeDisabled={busy} onClose={onClose} onExited={onExited}>
    <form className="modal-stack" onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <p className="text-sm modal-muted">From “{source.name}” · {eventInfo(source.event).name}{solves ? ` · ${solves.length} solves` : ''}</p>
      {action === 'split' ? <label className="modal-field"><span className="modal-label">New session name</span>
        <input className="input w-full" value={name} maxLength={30} required disabled={busy} onChange={(event) => setName(event.target.value)} />
      </label> : <label className="modal-field"><span className="modal-label">Destination session (same event)</span>
        <select className="input w-full" value={destination?.id ?? ''} required disabled={busy} onChange={(event) => { setDestinationId(event.target.value); setConfirmed(false) }}>
          <option value="" disabled>Choose a session</option>
          {destinations.map((session) => <option key={session.id} value={session.id}>{session.name}</option>)}
        </select>
      </label>}
      {action === 'merge' ? <>
        <p className="text-sm modal-muted">All solves in “{source.name}” will move to {destination ? `“${destination.name}”` : 'the destination'}. The original session will be removed. This cannot be undone.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy || !destination} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I understand the original session will be removed.</label>
      </> : <fieldset className="min-w-0 space-y-2" disabled={busy}>
        <legend className="modal-label">Select solves ({selected.size} selected)</legend>
        {action === 'split' && <p className="text-sm modal-muted">Selected solves go into the new session. Leave at least one solve in the original session.</p>}
        {!solves ? <p role="status" className="text-sm modal-muted">Loading solves…</p> : !solves.length ? <p className="text-sm modal-muted">No solves to select.</p> : <>
          <div className="max-h-52 overflow-y-auto rounded-md border border-[var(--app-border)]">
            {shown.map((solve, index) => <label className="flex min-h-10 cursor-pointer items-center gap-2 px-2 text-sm" key={solve.id}>
              <input type="checkbox" checked={selected.has(solve.id)} onChange={(event) => {
                const checked = event.target.checked
                setSelected((previous) => { const next = new Set(previous); if (checked) next.add(solve.id); else next.delete(solve.id); return next })
              }} />
              <span>#{solves.length - currentPage * SOLVES_PER_PAGE - index} · {formatTime(effectiveTime(solve), precision)} · {formatDate(solve.createdAt)}{solve.comment ? ` · ${solve.comment}` : ''}</span>
            </label>)}
          </div>
          {pageCount > 1 && <div className="flex items-center justify-between gap-2 text-sm">
            <button type="button" className="btn-ghost" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Newer</button>
            <span>{currentPage + 1} / {pageCount}</span>
            <button type="button" className="btn-ghost" disabled={currentPage + 1 === pageCount} onClick={() => setPage(currentPage + 1)}>Older</button>
          </div>}
        </>}
      </fieldset>}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" className={action === 'merge' ? 'btn-danger' : 'btn-primary'} disabled={!ready || busy}>{busy ? 'Saving…' : SOLVE_ACTION_LABELS[action]}</button>
      </div>
    </form>
  </Modal>
}

export function SessionSelector({ sessions, session, onSelect }: Props) {
  const [action, setAction] = useState<Action | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [target, setTarget] = useState<Session | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const index = sessions.findIndex((s) => s.id === session?.id)
  const hasDestination = sessions.some((item) => item.id !== session?.id && item.event === session?.event)
  const solveAction = action === 'move' || action === 'split' || action === 'merge' ? action : null

  const move = async (direction: -1 | 1) => {
    const other = sessions[index + direction]
    if (!session || !other) return
    try {
      await db.transaction('rw', db.sessions, async () => {
        await db.sessions.update(session.id, { order: other.order })
        await db.sessions.update(other.id, { order: session.order })
      })
    } catch {
      setError('Could not reorder sessions. Please try again.')
    }
  }

  const openAction = (next: Action) => {
    setError('')
    if (next === 'up' || next === 'down') {
      void move(next === 'up' ? -1 : 1)
      return
    }
    setTarget(session)
    setName(next === 'rename' ? session?.name ?? '' : `Session ${sessions.length + 1}`)
    setAction(next)
    setDialogOpen(true)
  }

  const submit = async () => {
    if (busy || !action) return
    if ((action === 'create' || action === 'rename') && (!name.trim() || name.trim().length > 30)) return
    setBusy(true)
    setError('')
    try {
      if (action === 'create') {
        const created = await createSession(name.trim(), target?.event ?? '333')
        onSelect(created.id)
      } else if (target) {
        if (action === 'rename') await db.sessions.update(target.id, { name: name.trim() })
        if (action === 'clear') await db.solves.where('sessionId').equals(target.id).delete()
        if (action === 'delete') {
          const remaining = sessions.find((s) => s.id !== target.id)
          if (!remaining) throw new Error('At least one session must remain.')
          await deleteSession(target.id)
          onSelect(remaining.id)
        }
      }
      setDialogOpen(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save changes. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const editingName = action === 'create' || action === 'rename'
  const title = action === 'create' ? 'New session' : action === 'rename' ? 'Rename session' : action === 'delete' ? 'Delete session' : 'Clear session'

  return (
    <div className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 sm:flex-1 sm:basis-0">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className="navbar-dropdown-trigger pointer-coarse:min-h-11" aria-label="Session" title={session?.name}
          style={{ maxWidth: 'min(220px, 100%)' }}
          onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
          <span className="truncate">{session?.name ?? 'Session'}</span>
          <ChevronDownIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label="Session" align="start" className="flex min-w-0 flex-col overflow-hidden p-0"
          style={{ width: 'min(220px, calc(100vw - 24px))', maxWidth: 'calc(100vw - 24px)', maxHeight: 'min(240px, var(--radix-dropdown-menu-content-available-height))', overflow: 'hidden' }}
          onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
          <SessionMenuViewport>
          <DropdownMenuGroup aria-label="Actions">
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => openAction('create')}>
              <PlusIcon aria-hidden="true" className="text-muted-foreground" />New session
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!session} onSelect={() => openAction('rename')}>
              <PencilIcon aria-hidden="true" className="text-muted-foreground" />Rename session
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" className="text-destructive/80" disabled={!session || sessions.length <= 1} onSelect={() => openAction('delete')}>
              <Trash2Icon aria-hidden="true" />Delete session
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasDestination} onSelect={() => openAction('move')}>
              <ArrowRightIcon aria-hidden="true" className="text-muted-foreground" />Move solves
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!session} onSelect={() => openAction('split')}>
              <SplitIcon aria-hidden="true" className="text-muted-foreground" />Split session
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasDestination} onSelect={() => openAction('merge')}>
              <MergeIcon aria-hidden="true" className="text-muted-foreground" />Merge session
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Sessions</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={session?.id ?? ''} onValueChange={onSelect} aria-label="Sessions">
            {sessions.map((s) => (
              <DropdownMenuRadioItem key={s.id} value={s.id} title={s.name} textValue={s.name}>
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          </SessionMenuViewport>
        </DropdownMenuContent>
      </DropdownMenu>
      <NavbarDropdown
        label="Cube type"
        value={session?.event ?? '333'}
        onChange={(value) => {
          setError('')
          if (session) void changeSessionEvent(session.id, value as EventId).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not change puzzle. Please try again.'))
        }}
        disabled={!session}
        options={[
          ...(session && !CUBEDESK_EVENTS.some((event) => event.id === session.event)
            ? [{ value: session.event, label: `${eventInfo(session.event).name} (saved session)` }] : []),
          ...CUBEDESK_EVENTS.map((event) => ({ value: event.id, label: event.name })),
        ]}
      />
      {error && !action && <span role="alert" className="w-full text-xs text-rose-400">{error}</span>}
      {solveAction && target && <SessionSolveDialog key={`${target.id}-${solveAction}`} action={solveAction} source={target} sessions={sessions} open={dialogOpen}
        onClose={() => setDialogOpen(false)} onExited={() => setAction(null)} onMerged={onSelect} />}
      {action && !solveAction && (
        <Modal open={dialogOpen} title={title} closeDisabled={busy} onClose={() => { if (!busy) setDialogOpen(false) }} onExited={() => setAction(null)}>
          <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="modal-stack">
            {editingName ? (
              <label className="modal-field">
                <span className="modal-label">Session name</span>
                <input autoFocus className="input w-full" value={name} onChange={(e) => setName(e.target.value.slice(0, 30))} maxLength={30} required disabled={busy} />
              </label>
            ) : (
              <p className="text-sm modal-muted">
                {action === 'delete' ? `Delete “${target?.name}” and all its solves?` : `Delete all solves in “${target?.name}”?`} This cannot be undone.
              </p>
            )}
            {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
            <div className="modal-actions">
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => setDialogOpen(false)}>Cancel</button>
              <button type="submit" className={editingName ? 'btn-primary' : 'btn-danger'} disabled={busy || (editingName && !name.trim())}>
                {busy ? 'Saving…' : action === 'create' ? 'Create' : action === 'rename' ? 'Save' : action === 'delete' ? 'Delete session' : 'Clear solves'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
