import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDownIcon as ScrollDownIcon, ChevronUpIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { changeSessionEvent, createSession, db, deleteSession } from '../../db/db'
import { CUBEDESK_EVENTS, eventInfo, type EventId } from '@rubik/shared/lib/events'
import type { Session } from '@rubik/shared/lib/types'
import { useArrowScroll } from '@rubik/shared/lib/useArrowScroll'
import { Modal } from '@rubik/shared/components/Modal'
import { PuzzleIcon } from './PuzzleIcon'
import { ChevronDownIcon } from '@rubik/shared/components/layout/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'

interface Props {
  sessions: Session[]
  session: Session | null
  onSelect: (id: string) => void
}

type Action = 'create' | 'rename' | 'clear' | 'delete' | 'up' | 'down'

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

export function SessionSelector({ sessions, session, onSelect }: Props) {
  const [action, setAction] = useState<Action | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [target, setTarget] = useState<Session | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const index = sessions.findIndex((s) => s.id === session?.id)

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
  const sessionActions = [
    { id: 'create', label: 'New session', icon: PlusIcon, disabled: false, destructive: false },
    { id: 'rename', label: 'Rename session', icon: PencilIcon, disabled: !session, destructive: false },
    { id: 'delete', label: 'Delete session', icon: Trash2Icon, disabled: !session || sessions.length <= 1, destructive: true },
  ] as const
  const currentId = session?.event ?? '333'
  const currentEvent = CUBEDESK_EVENTS.find((event) => event.id === currentId) ?? { id: currentId, name: eventInfo(currentId).name }
  const puzzleOptions = CUBEDESK_EVENTS.some((event) => event.id === currentId) ? CUBEDESK_EVENTS : [currentEvent, ...CUBEDESK_EVENTS]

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
          <div className="flex items-center gap-1 py-0.5 pr-0.5">
            <DropdownMenuLabel className="min-w-0 flex-1">Sessions</DropdownMenuLabel>
            <DropdownMenuGroup aria-label="Session actions" className="menu-toolbar">
              {sessionActions.map(({ id, label, icon: Icon, disabled, destructive }) => (
                <DropdownMenuItem key={id} aria-label={label} title={label} disabled={disabled} data-action={id}
                  variant={destructive ? 'destructive' : 'default'} className="menu-toolbar-action"
                  onSelect={() => openAction(id)}>
                  <Icon aria-hidden="true" />
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </div>
          <DropdownMenuSeparator />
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
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className="navbar-dropdown-trigger puzzle-trigger pointer-coarse:min-h-11" aria-label="Cube type"
          title={currentEvent.name} disabled={!session}
          onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
          <PuzzleIcon event={currentEvent.id} className="puzzle-icon" />
          <ChevronDownIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label="Cube type" align="start" className="puzzle-grid-menu"
          onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
          <DropdownMenuRadioGroup value={currentEvent.id} aria-label="Cube types" className="puzzle-grid"
            onValueChange={(value) => {
              setError('')
              if (session) void changeSessionEvent(session.id, value as EventId).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not change puzzle. Please try again.'))
            }}>
            {puzzleOptions.map((event) => (
              <DropdownMenuRadioItem key={event.id} value={event.id} aria-label={event.name} title={event.name}
                textValue={event.name} className="puzzle-tile">
                <PuzzleIcon event={event.id} className="puzzle-icon" />
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && !action && <span role="alert" className="w-full text-xs text-rose-400">{error}</span>}
      {action && (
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
