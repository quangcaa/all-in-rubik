import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { XIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Sheet, SheetContent, SheetTitle } from './ui/sheet'
import { Button } from './ui/button'

export const useModalCount = create<{ count: number }>(() => ({ count: 0 }))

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
  const opener = useRef<HTMLElement | null>(null)
  const [present, setPresent] = useState(open)
  const closing = useRef(false)
  const latest = useRef(onExited)
  useLayoutEffect(() => { latest.current = onExited })
  useLayoutEffect(() => {
    if (!open) return
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPresent(true)
  }, [open])
  useEffect(() => {
    if (!present) return
    useModalCount.setState((state) => ({ count: state.count + 1 }))
    return () => { useModalCount.setState((state) => ({ count: Math.max(0, state.count - 1) })) }
  }, [present])
  useEffect(() => {
    if (open || !present) return
    const timeout = setTimeout(() => {
      setPresent(false)
      latest.current?.()
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200)
    return () => clearTimeout(timeout)
  }, [open, present])
  const requestClose = () => {
    if (closeDisabled || closing.current || !open) return
    closing.current = true
    void Promise.resolve(onClose()).finally(() => { closing.current = false })
  }
  const interactionProps = {
    'aria-describedby': undefined,
    'aria-busy': closeDisabled || undefined,
    onEscapeKeyDown: (event: KeyboardEvent) => { event.stopPropagation(); if (closeDisabled) event.preventDefault() },
    onPointerDownOutside: (event: Event) => { if (closeDisabled) event.preventDefault() },
    onCloseAutoFocus: (event: Event) => { if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus({ preventScroll: true }) } },
  }
  const actions = <div className="modal-header-actions">{headerActions}<Button type="button" variant="icon-action" size="icon-sm" disabled={closeDisabled} onClick={requestClose} aria-label="Close dialog"><XIcon /></Button></div>
  if (variant === 'drawer') return <Sheet open={open} onOpenChange={(next) => { if (!next) requestClose() }}>
    <SheetContent side="left" showCloseButton={false} className="app-navigation-sheet" {...interactionProps}>
      <header className="modal-header"><SheetTitle>{title ?? 'Navigation'}</SheetTitle>{actions}</header>
      <div className="min-h-0 flex-1">{children}</div>
    </SheetContent>
  </Sheet>
  return <Dialog open={open} onOpenChange={(next) => { if (!next) requestClose() }}>
    <DialogContent showCloseButton={false} className={`modal-surface app-dialog ${wide ? 'modal-wide' : ''}`} {...interactionProps}>
      <DialogHeader className="modal-header"><DialogTitle>{title ?? 'Dialog'}</DialogTitle>{actions}</DialogHeader>
      <div className="modal-body">{children}</div>
    </DialogContent>
  </Dialog>
}
