import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'

export const useModalCount = create<{ count: number }>(() => ({ count: 0 }))
const stack: symbol[] = []
const focusable = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
const exitDuration = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140
let previousOverflow = ''

export function Modal({ open, onClose, onExited, title, children, wide, headerActions, closeDisabled = false, variant = 'dialog' }: {
  open: boolean
  onClose: () => void | Promise<void>
  onExited?: () => void
  title?: ReactNode
  children: ReactNode
  wide?: boolean
  headerActions?: ReactNode
  closeDisabled?: boolean
  variant?: 'dialog' | 'drawer'
}) {
  useModalCount((s) => s.count)
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const [token] = useState(() => Symbol('dialog'))
  const [opener] = useState(() => typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null)
  const [present, setPresent] = useState(open)
  const [previousOpen, setPreviousOpen] = useState(open)
  if (previousOpen !== open) {
    setPreviousOpen(open)
    if (open) setPresent(true)
  }
  const closing = useRef(false)
  const requestClose = () => {
    if (closeDisabled || !open || closing.current || stack.at(-1) !== token) return
    closing.current = true
    void Promise.resolve(onClose()).finally(() => { closing.current = false })
  }
  const latest = useRef({ requestClose, onExited })
  useLayoutEffect(() => { latest.current = { requestClose, onExited } })

  useEffect(() => {
    if (open || !present) return
    const timeout = setTimeout(() => { setPresent(false); latest.current.onExited?.() }, exitDuration())
    return () => clearTimeout(timeout)
  }, [open, present])

  useEffect(() => {
    if (!present) return
    if (!stack.length) {
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    stack.push(token)
    useModalCount.setState({ count: stack.length })
    const getTargets = () => Array.from(panel.current?.querySelectorAll<HTMLElement>(focusable) ?? []).filter((el) => el.getClientRects().length && !el.closest('[inert]'))
    const focus = () => {
      if (!panel.current?.contains(document.activeElement)) (getTargets().find((el) => el.hasAttribute('autofocus')) ?? panel.current)?.focus({ preventScroll: true })
    }
    focus()
    const onKey = (e: KeyboardEvent) => {
      if (stack.at(-1) !== token) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        latest.current.requestClose()
      } else if (e.key === 'Tab') {
        const targets = getTargets()
        const first = targets[0] ?? panel.current
        const last = targets.at(-1) ?? panel.current
        if (!panel.current?.contains(document.activeElement) || document.activeElement === panel.current || (e.shiftKey ? document.activeElement === first : document.activeElement === last) || !targets.length) {
          e.preventDefault()
          ;(e.shiftKey ? last : first)?.focus()
        }
      }
    }
    const onFocus = (e: FocusEvent) => {
      if (stack.at(-1) === token && !panel.current?.contains(e.target as Node)) focus()
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('focusin', onFocus)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('focusin', onFocus)
      const wasTop = stack.at(-1) === token
      stack.splice(stack.indexOf(token), 1)
      useModalCount.setState({ count: stack.length })
      if (!stack.length) document.body.style.overflow = previousOverflow
      if (wasTop && opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [present, token, opener])

  if (!present) return null
  return createPortal(
    <div className={`modal-backdrop${variant === 'drawer' ? ' modal-drawer' : ''}`} data-state={open ? 'open' : 'closing'} style={{ zIndex: 100 + Math.max(0, stack.indexOf(token)) }} onMouseDown={(e) => { if (e.target === e.currentTarget) requestClose() }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={closeDisabled || undefined} tabIndex={-1} className={`modal-surface ${wide ? 'modal-wide' : ''}`}>
        <header className="modal-header">
          <h2 id={titleId}>{title ?? 'Dialog'}</h2>
          <div className="modal-header-actions">
            {headerActions}
            <button type="button" className="btn-ghost modal-close" disabled={closeDisabled || !open} onClick={requestClose} aria-label="Close dialog"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
          </div>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>, document.body,
  )
}
