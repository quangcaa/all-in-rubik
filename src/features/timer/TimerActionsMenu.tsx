import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useSettings } from '../../store/settings'
import { useFocusMode } from '../../components/layout/focusMode'
import { ChevronDownIcon, FullscreenIcon, SettingsIcon, TargetIcon, TimerIcon } from '../../components/layout/icons'

export function TimerActionsMenu() {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const [error, setError] = useState('')
  const [position, setPosition] = useState({ left: 0, top: 0, maxHeight: 320, maxWidth: Math.max(0, window.innerWidth - 16) })
  const inspection = useSettings((s) => s.inspection)
  const set = useSettings((s) => s.set)
  const manualFocus = useFocusMode((s) => s.manualFocus)
  const setManualFocus = useFocusMode((s) => s.setManualFocus)
  const firstItem = useRef(0)

  const close = (restore = true) => {
    setOpen(false)
    if (restore) trigger.current?.focus({ preventScroll: true })
  }
  const show = (last = false) => {
    firstItem.current = last ? 3 : 0
    setOpen(true)
  }

  useEffect(() => {
    const change = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      if (!trigger.current || !menu.current) return
      const rect = trigger.current.getBoundingClientRect()
      const viewport = window.visualViewport
      const left = viewport?.offsetLeft ?? 0
      const top = viewport?.offsetTop ?? 0
      const width = viewport?.width ?? window.innerWidth
      const height = viewport?.height ?? window.innerHeight
      const below = Math.max(0, top + height - rect.bottom - 12)
      const above = Math.max(0, rect.top - top - 12)
      const upward = below < menu.current.scrollHeight && above > below
      const maxHeight = upward ? above : below
      const menuHeight = Math.min(menu.current.scrollHeight, maxHeight)
      setPosition({
        left: Math.max(left + 8, Math.min(rect.right - menu.current.offsetWidth, left + width - menu.current.offsetWidth - 8)),
        top: upward ? rect.top - menuHeight - 4 : rect.bottom + 4,
        maxHeight,
        maxWidth: Math.max(0, width - 16),
      })
    }
    place()
    menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]')[firstItem.current]?.focus()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!trigger.current?.contains(target) && !menu.current?.contains(target)) close(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onMenuKey = (event: KeyboardEvent) => {
    event.stopPropagation()
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])
    const current = items.indexOf(document.activeElement as HTMLElement)
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[index]?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      close()
    } else if (event.key === ' ') {
      event.preventDefault()
      items[current]?.click()
    }
  }

  const toggleFullscreen = async () => {
    close()
    setError('')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setError('Full screen is not available in this browser.')
    }
  }

  return <>
    <button ref={trigger} type="button" className="timer-actions-trigger" aria-label="Timer actions"
      aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => open ? close() : show()}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          show(event.key === 'ArrowUp')
        }
      }} onKeyUp={(event) => event.stopPropagation()}>
      <ChevronDownIcon width="14" height="14" />
    </button>
    {error && <span className="timer-actions-error" role="status">{error}</span>}
    {open && createPortal(<div ref={menu} id={id} role="menu" aria-label="Timer actions" className="timer-actions-menu"
      style={position} onKeyDown={onMenuKey} onKeyUp={(event) => event.stopPropagation()}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close(false) }}>
      <button type="button" role="menuitem" tabIndex={-1} onClick={() => { void toggleFullscreen() }}>
        <FullscreenIcon /><span>{fullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
      </button>
      <button type="button" role="menuitemcheckbox" aria-checked={manualFocus} tabIndex={-1}
        onClick={() => { close(); setManualFocus(!manualFocus) }}>
        <TargetIcon /><span>Focus Mode</span><span className="timer-actions-check" aria-hidden="true">{manualFocus ? '✓' : ''}</span>
      </button>
      <button type="button" role="menuitemcheckbox" aria-checked={inspection} tabIndex={-1}
        onClick={() => { close(); set('inspection', !inspection) }}>
        <TimerIcon /><span>Inspection</span><span className="timer-actions-check" aria-hidden="true">{inspection ? '✓' : ''}</span>
      </button>
      <Link to="/settings" role="menuitem" tabIndex={-1} onClick={() => close(false)}><SettingsIcon /><span>Timer Settings</span></Link>
    </div>, document.body)}
  </>
}
