import { useRef, useState } from 'react'
import { Modal } from './Modal'
import { useDialogs, type DialogRequest } from './dialogs'

export function DialogHost() {
  const current = useDialogs((s) => s.requests[0])
  if (!current) return null
  return <RequestDialog key={current.id} request={current} />
}

function RequestDialog({ request: current }: { request: DialogRequest }) {
  const [value, setValue] = useState(current.initialValue ?? '')
  const [open, setOpen] = useState(true)
  const result = useRef<string | null | undefined>(undefined)
  const finish = (value: string | null) => {
    if (result.current !== undefined) return
    result.current = value
    setOpen(false)
  }
  return <Modal open={open} title={current.title} onClose={() => finish(null)} onExited={() => {
    useDialogs.setState((s) => ({ requests: s.requests.slice(1) }))
    current.resolve(result.current ?? null)
  }}>
    <form className="modal-stack" onSubmit={(e) => { e.preventDefault(); finish(current.initialValue === undefined ? 'confirmed' : value.trim()) }}>
      {current.initialValue === undefined ? <p className="text-sm modal-muted">{current.message}</p> : <label className="modal-field"><span className="modal-label">{current.message}</span><input autoFocus className="input w-full" value={value} onChange={(e) => setValue(e.target.value)} disabled={!open} required /></label>}
      <div className="modal-actions"><button type="button" className="btn-ghost" disabled={!open} onClick={() => finish(null)}>Cancel</button><button type="submit" className={current.initialValue === undefined ? 'btn-danger' : 'btn-primary'} disabled={!open || (current.initialValue !== undefined && !value.trim())}>{current.initialValue === undefined ? 'Confirm' : 'Save'}</button></div>
    </form>
  </Modal>
}
