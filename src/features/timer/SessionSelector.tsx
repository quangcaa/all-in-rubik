import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDownIcon as ScrollDownIcon, ChevronUpIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { createSession, db, deleteSession } from '../../db/db'
import { CUBEDESK_EVENTS, eventInfo, type EventId } from '../../lib/events'
import type { Session } from '../../lib/types'
import { Modal } from '../../components/Modal'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { ChevronDownIcon } from '../../components/layout/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'

interface Props {
  sessions: Session[]
  session: Session | null
  onSelect: (id: string) => void
}

type Action = 'create' | 'rename' | 'clear' | 'delete' | 'up' | 'down'

function SessionMenuViewport({ children }: { children: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [canScroll, setCanScroll] = useState({ up: false, down: false })

  const stopScrolling = () => {
    if (timerRef.current !== null) clearInterval(timerRef.current)
    timerRef.current = null
  }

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
    return () => {
      observer.disconnect()
      stopScrolling()
    }
  }, [])

  const scroll = (direction: -1 | 1) => {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollTop += direction * 12
    if (viewport.scrollTop <= 0 || viewport.scrollTop >= viewport.scrollHeight - viewport.clientHeight - 1) stopScrolling()
    updateScroll()
  }

  const startScrolling = (direction: -1 | 1) => {
    stopScrolling()
    timerRef.current = setInterval(() => scroll(direction), 50)
    scroll(direction)
  }

  const scrollButton = (direction: -1 | 1) => (
    <button type="button" tabIndex={-1} aria-label={direction === -1 ? 'Scroll up' : 'Scroll down'}
      className="z-10 flex shrink-0 cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') startScrolling(direction) }}
      onPointerLeave={stopScrolling} onPointerUp={stopScrolling} onPointerCancel={stopScrolling}
      onPointerDown={(event) => { event.preventDefault(); startScrolling(direction) }}
      onClick={() => scroll(direction)}>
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
          if (session) void db.sessions.update(session.id, { event: value as EventId }).catch(() => setError('Could not change puzzle. Please try again.'))
        }}
        disabled={!session}
        options={[
          ...(session && !CUBEDESK_EVENTS.some((event) => event.id === session.event)
            ? [{ value: session.event, label: `${eventInfo(session.event).name} (saved session)` }] : []),
          ...CUBEDESK_EVENTS.map((event) => ({ value: event.id, label: event.name })),
        ]}
      />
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
