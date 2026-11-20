import { useState } from 'react'
import { createSession, db, deleteSession } from '../../db/db'
import { CUBEDESK_EVENTS, eventInfo, type EventId } from '../../lib/events'
import type { Session } from '../../lib/types'
import { Modal } from '../../components/Modal'

interface Props {
  sessions: Session[]
  session: Session | null
  onSelect: (id: string) => void
}

type Action = 'create' | 'rename' | 'clear' | 'delete' | 'up' | 'down'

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
    if ((action === 'create' || action === 'rename') && !name.trim()) return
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
      <select
        className="select session-select min-w-0 flex-1 sm:max-w-[12rem] sm:flex-none"
        value={session?.id ?? ''}
        onChange={(e) => {
          const value = e.target.value
          // Action options are commands, not the newly selected session.
          e.currentTarget.value = session?.id ?? ''
          if (value.startsWith('action:')) openAction(value.slice(7) as Action)
          else onSelect(value)
        }}
        aria-label="Session"
      >
        <optgroup label="Sessions">
          {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </optgroup>
        <optgroup label="Session actions">
          <option value="action:create">+ New session…</option>
          <option value="action:rename" disabled={!session}>Rename…</option>
          <option value="action:delete" disabled={!session || sessions.length <= 1}>Delete session…</option>
        </optgroup>
      </select>
      <select
        className="select min-w-0 flex-1 sm:max-w-[12rem] sm:flex-none"
        value={session?.event ?? '333'}
        onChange={(e) => {
          if (session) void db.sessions.update(session.id, { event: e.target.value as EventId }).catch(() => setError('Could not change puzzle. Please try again.'))
        }}
        aria-label="Cube type"
        disabled={!session}
      >
        {session && !CUBEDESK_EVENTS.some((event) => event.id === session.event) && <option value={session.event}>{eventInfo(session.event).name} (saved session)</option>}
        {CUBEDESK_EVENTS.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
      </select>
      {error && !action && <span role="alert" className="w-full text-xs text-rose-400">{error}</span>}
      {action && (
        <Modal open={dialogOpen} title={title} closeDisabled={busy} onClose={() => { if (!busy) setDialogOpen(false) }} onExited={() => setAction(null)}>
          <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="modal-stack">
            {editingName ? (
              <label className="modal-field">
                <span className="modal-label">Session name</span>
                <input autoFocus className="input w-full" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required disabled={busy} />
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
