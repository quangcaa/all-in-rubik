import { useId, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Modal } from '@rubik/shared/components/Modal'
import { confirmDialog } from '@rubik/shared/components/dialogs'
import { db } from '../../db/db'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'
import { formatDate, formatSolve, formatTime } from '@rubik/shared/lib/format'
import type { Penalty, Solve } from '@rubik/shared/lib/types'
import { useSettings } from '../../store/settings'
import { ScramblePreview } from './ScramblePreview'
import { SolveReplay } from './SolveReplay'

type Tab = 'scramble' | 'notes' | 'replay'
type Feedback = { text: string; error?: boolean }

export function SolveDetailModal({ solve, index, precision, event, onClose }: {
  solve: Solve
  index: number
  precision: 2 | 3
  event: EventId
  onClose: () => void
}) {
  const confirmBeforeDelete = useSettings((s) => s.confirmBeforeDelete)
  const session = useLiveQuery(() => db.sessions.get(solve.sessionId), [solve.sessionId])
  const [comment, setComment] = useState(solve.comment ?? '')
  const [savedComment, setSavedComment] = useState(solve.comment ?? '')
  const [tab, setTab] = useState<Tab>('scramble')
  const [open, setOpen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>({ text: '' })
  const pending = useRef(false)
  const notes = useRef<HTMLTextAreaElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const id = useId()
  const puzzle = eventInfo(session?.event ?? event)
  const date = new Date(solve.createdAt)
  const validDate = Number.isFinite(date.getTime())
  const dirty = comment !== savedComment
  const availableTabs: Tab[] = solve.moves ? ['scramble', 'notes', 'replay'] : ['scramble', 'notes']

  // One write at a time, including the interval before React renders busy state.
  const perform = async (action: () => Promise<void>, error: string) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setFeedback({ text: '' })
    try { await action() }
    catch { setFeedback({ text: error, error: true }) }
    finally { pending.current = false; setBusy(false) }
  }
  const saveNotes = async () => {
    if (!dirty) return
    const updated = await db.solves.update(solve.id, { comment: comment || undefined })
    if (!updated) throw new Error('Solve no longer exists')
    setSavedComment(comment)
  }
  const done = () => perform(async () => {
    await saveNotes()
    setOpen(false)
  }, 'Could not save notes. Please try again before closing.')
  const remove = () => perform(async () => {
    if (confirmBeforeDelete && !await confirmDialog('Delete this solve? This cannot be undone.')) return
    await db.solves.delete(solve.id)
    onClose()
  }, 'Could not delete this solve. Please try again.')
  const changePenalty = (penalty: Penalty) => perform(async () => {
    const updated = await db.solves.update(solve.id, { penalty })
    if (!updated) throw new Error('Solve no longer exists')
  }, 'Could not update the penalty. Please try again.')
  const copy = (scrambleOnly: boolean) => perform(async () => {
    await navigator.clipboard.writeText(scrambleOnly ? solve.scramble : `${formatSolve(solve, precision)}   ${solve.scramble}`)
    setFeedback({ text: scrambleOnly ? 'Scramble copied.' : 'Result copied.' })
  }, 'Could not copy. Check clipboard permission and try again.')

  return (
    <Modal open={open} onClose={done} onExited={onClose} closeDisabled={busy}
      title={`Solve #${index + 1}`} wide={tab === 'replay'}
      headerActions={<>
        <button type="button" className="btn-ghost modal-delete" disabled={busy} onClick={remove}>Delete</button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => { setTab('notes'); requestAnimationFrame(() => notes.current?.focus()) }}>Edit notes</button>
      </>}>
      <div className="solve-detail">
        <section className="solve-detail-overview" aria-label="Solve result">
          <div className="solve-detail-time font-mono">{formatSolve(solve, precision)}</div>
          <div className="solve-detail-session">{session?.name ?? 'Current session'}</div>
          <div className="solve-detail-controls">
            <span className="solve-detail-event">{puzzle.name}</span>
            <div className="solve-detail-penalties" role="group" aria-label="Penalty">
              {(['none', '+2', 'DNF'] as Penalty[]).map((penalty) => (
                <button key={penalty} type="button" className="solve-detail-penalty"
                  aria-pressed={solve.penalty === penalty} disabled={busy} onClick={() => changePenalty(penalty)}>
                  {penalty === 'none' ? 'OK' : penalty}
                </button>
              ))}
            </div>
          </div>
          <time className="solve-detail-date" dateTime={validDate ? date.toISOString() : undefined}>{validDate ? formatDate(solve.createdAt) : 'Date unavailable'}</time>
          {solve.penalty !== 'none' && <span className="solve-detail-original modal-muted">Recorded time {formatTime(solve.time, precision)}</span>}
        </section>
        <div ref={tabs} className="solve-detail-tabs" role="tablist" aria-label="Solve details"
          onKeyDown={(e) => {
            const current = availableTabs.indexOf(tab)
            const next = e.key === 'ArrowRight' ? (current + 1) % availableTabs.length
              : e.key === 'ArrowLeft' ? (current + availableTabs.length - 1) % availableTabs.length
              : e.key === 'Home' ? 0 : e.key === 'End' ? availableTabs.length - 1 : -1
            if (next < 0) return
            e.preventDefault()
            setTab(availableTabs[next])
            tabs.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus()
          }}>
          {availableTabs.map((item) => <button key={item} type="button" role="tab" id={`${id}-${item}-tab`}
            aria-selected={tab === item} aria-controls={`${id}-${item}-panel`} tabIndex={tab === item ? 0 : -1}
            className="btn-ghost" onClick={() => setTab(item)}>
            {item === 'scramble' ? 'Scramble' : item === 'notes' ? 'Notes' : 'Replay'}
            {item === 'notes' && dirty && <span className="solve-detail-unsaved" aria-label="Unsaved notes">*</span>}
          </button>)}
        </div>
        <div role="tabpanel" id={`${id}-scramble-panel`} aria-labelledby={`${id}-scramble-tab`} hidden={tab !== 'scramble'} tabIndex={0}>
          {tab === 'scramble' && <>
            {solve.scramble ? <div className="solve-detail-preview" role="img" aria-label={`${puzzle.name} scramble preview`}>
              <ScramblePreview event={session?.event ?? event} scramble={solve.scramble} mode="2D" />
            </div> : <p className="solve-detail-no-preview modal-muted">No scramble recorded for this solve.</p>}
            <p className="solve-detail-scramble font-mono">{solve.scramble || 'No scramble'}</p>
            <div className="solve-detail-copy"><button type="button" className="btn-ghost" disabled={busy || !solve.scramble} onClick={() => copy(true)}>Copy scramble</button></div>
          </>}
        </div>
        <div role="tabpanel" id={`${id}-notes-panel`} aria-labelledby={`${id}-notes-tab`} hidden={tab !== 'notes'} tabIndex={0}>
          <div className="modal-field solve-detail-notes">
            <label htmlFor={`${id}-notes`} className="modal-label">Notes for this solve</label>
            <textarea ref={notes} id={`${id}-notes`} className="input" rows={5} value={comment} disabled={busy}
              placeholder="What went well? What would you change?" onChange={(e) => setComment(e.target.value)}
              aria-describedby={`${id}-notes-hint`} />
            <div className="solve-detail-notes-footer">
              <p id={`${id}-notes-hint`} className="modal-muted">{dirty ? 'Unsaved changes. Saved when you close.' : 'All notes saved.'}</p>
              <button type="button" className="btn-primary" disabled={busy || !dirty} onClick={() => perform(async () => {
                await saveNotes()
                setFeedback({ text: 'Notes saved.' })
              }, 'Could not save notes. Please try again.')}>{busy ? 'Please wait...' : 'Save notes'}</button>
            </div>
          </div>
        </div>
        {solve.moves && <div role="tabpanel" id={`${id}-replay-panel`} aria-labelledby={`${id}-replay-tab`} hidden={tab !== 'replay'} tabIndex={0}>
          {tab === 'replay' && <SolveReplay solve={solve} event={session?.event ?? event} />}
        </div>}
        <p role="status" className={`modal-status ${feedback.error ? 'modal-error' : 'modal-muted'}`}>{feedback.text}</p>
        <footer className="modal-actions solve-detail-actions">
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => copy(false)}>Copy result</button>
          <button type="button" className={tab === 'notes' ? 'btn-ghost' : 'btn-primary'} disabled={busy} onClick={done}>{busy ? 'Please wait...' : 'Done'}</button>
        </footer>
      </div>
    </Modal>
  )
}
