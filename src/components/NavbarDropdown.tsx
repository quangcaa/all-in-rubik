import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'

interface Option {
  value: string
  label: string
  disabled?: boolean
  group?: string
}

interface Props {
  label: string
  value: string
  options: Option[]
  disabled?: boolean
  onChange: (value: string) => void
}

export function NavbarDropdown({ label, value, options, disabled, onChange }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [position, setPosition] = useState({ left: 0, top: 0, maxHeight: 0 })
  const expanded = open && !disabled
  const selected = options.find((option) => option.value === value)

  const show = (last = false) => {
    const selectedIndex = options.findIndex((option) => option.value === value && !option.disabled)
    const enabled = options.map((option, index) => option.disabled ? -1 : index).filter((index) => index >= 0)
    setActive(selectedIndex >= 0 ? selectedIndex : (last ? enabled.at(-1) : enabled[0]) ?? -1)
    setOpen(true)
  }

  const choose = (index: number) => {
    const option = options[index]
    if (!option || option.disabled) return
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
    onChange(option.value)
  }

  useLayoutEffect(() => {
    if (!expanded) return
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
      const upward = below < Math.min(menu.current.scrollHeight, 320) && above > below
      const maxHeight = Math.min(320, upward ? above : below)
      const menuHeight = Math.min(menu.current.scrollHeight, maxHeight)
      setPosition({
        left: Math.max(left + 8, Math.min(rect.left, left + width - menu.current.offsetWidth - 8)),
        top: upward ? rect.top - menuHeight - 4 : rect.bottom + 4,
        maxHeight,
      })
    }
    place()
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
  }, [expanded, options])

  useEffect(() => {
    if (!expanded) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!trigger.current?.contains(target) && !menu.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [expanded])

  useEffect(() => {
    if (expanded) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [expanded, active, id])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    event.stopPropagation()
    if (event.key === 'Escape') {
      if (expanded) event.preventDefault()
      setOpen(false)
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const enabled = options.map((option, index) => option.disabled ? -1 : index).filter((index) => index >= 0)
      if (!expanded) show(event.key === 'ArrowUp' || event.key === 'End')
      if (event.key === 'Home') setActive(enabled[0] ?? -1)
      else if (event.key === 'End') setActive(enabled.at(-1) ?? -1)
      else if (expanded && enabled.length) {
        const next = enabled.indexOf(active) + (event.key === 'ArrowDown' ? 1 : -1)
        setActive(enabled[(next + enabled.length) % enabled.length])
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (expanded) choose(active)
      else show()
    }
  }

  const groups = [...new Set(options.map((option) => option.group))]
  return <>
    <button ref={trigger} type="button" className="navbar-dropdown-trigger" role="combobox"
      aria-label={label} aria-haspopup="listbox" aria-expanded={expanded} aria-controls={expanded ? id : undefined}
      aria-activedescendant={expanded && active >= 0 ? `${id}-option-${active}` : undefined}
      title={selected?.label} disabled={disabled} onClick={() => expanded ? setOpen(false) : show()} onKeyDown={onKeyDown}
      onKeyUp={(event) => event.stopPropagation()} onBlur={() => setOpen(false)}>
      <span>{selected?.label ?? ''}</span>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {expanded && createPortal(
      <div ref={menu} id={id} role="listbox" aria-label={label} className="navbar-dropdown-menu" style={position}
        onMouseDown={(event) => event.preventDefault()}>
        {groups.map((group) => <div key={group ?? ''} role={group ? 'group' : undefined} aria-label={group}>
          {group && <div className="navbar-dropdown-group" aria-hidden="true">{group}</div>}
          {options.map((option, index) => option.group !== group ? null : <div key={option.value}
            id={`${id}-option-${index}`} role="option" aria-selected={option.value === value} aria-disabled={option.disabled || undefined}
            title={option.label} className={`navbar-dropdown-option${index === active ? ' is-active' : ''}`}
            onPointerMove={() => { if (!option.disabled) setActive(index) }} onClick={() => choose(index)}>
            <span className="navbar-dropdown-check" aria-hidden="true">{option.value === value && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m5 12 4 4L19 6" /></svg>}</span>
            <span>{option.label}</span>
          </div>)}
        </div>)}
      </div>, document.body,
    )}
  </>
}
