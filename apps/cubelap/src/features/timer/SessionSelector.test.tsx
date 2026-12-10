/// <reference types="node" />
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Menu from '@rubik/shared/components/ui/dropdown-menu'
import type { Session } from '@rubik/shared/lib/types'

const { captured } = vi.hoisted(() => ({ captured: {
  root: undefined as ComponentProps<typeof Menu.DropdownMenu> | undefined,
  trigger: undefined as ComponentProps<typeof Menu.DropdownMenuTrigger> | undefined,
  content: undefined as ComponentProps<typeof Menu.DropdownMenuContent> | undefined,
  radioGroup: undefined as ComponentProps<typeof Menu.DropdownMenuRadioGroup> | undefined,
  radios: [] as ComponentProps<typeof Menu.DropdownMenuRadioItem>[],
  actions: [] as ComponentProps<typeof Menu.DropdownMenuItem>[],
  labels: [] as ComponentProps<typeof Menu.DropdownMenuLabel>[],
  actionGroup: undefined as ComponentProps<typeof Menu.DropdownMenuGroup> | undefined,
} }))

vi.mock('@rubik/shared/components/ui/dropdown-menu', () => {
  const children = ({ children }: { children?: ReactNode }) => <>{children}</>
  return {
    DropdownMenu: (props: ComponentProps<typeof Menu.DropdownMenu>) => { captured.root = props; return children(props) },
    DropdownMenuTrigger: (props: ComponentProps<typeof Menu.DropdownMenuTrigger>) => { captured.trigger = props; return <button title={props.title}>{props.children}</button> },
    DropdownMenuContent: (props: ComponentProps<typeof Menu.DropdownMenuContent>) => { captured.content = props; return children(props) },
    DropdownMenuGroup: (props: ComponentProps<typeof Menu.DropdownMenuGroup>) => { captured.actionGroup = props; return children(props) },
    DropdownMenuLabel: (props: ComponentProps<typeof Menu.DropdownMenuLabel>) => { captured.labels.push(props); return children(props) },
    DropdownMenuSeparator: () => <hr />,
    DropdownMenuRadioGroup: (props: ComponentProps<typeof Menu.DropdownMenuRadioGroup>) => { captured.radioGroup = props; return children(props) },
    DropdownMenuRadioItem: (props: ComponentProps<typeof Menu.DropdownMenuRadioItem>) => { captured.radios.push(props); return children(props) },
    DropdownMenuItem: (props: ComponentProps<typeof Menu.DropdownMenuItem>) => { captured.actions.push(props); return children(props) },
  }
})

vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => [] }))
vi.mock('../../db/db', () => ({ updateSessionSolves: vi.fn() }))

import { updateSessionSolves } from '../../db/db'
import { useSettings } from '../../store/settings'
import { SessionSelector } from './SessionSelector'

const sessions: Session[] = [
  { id: 'action:create', name: 'A long session name to truncate', event: '333', order: 0, createdAt: 0 },
  { id: 'second', name: 'Practice', event: '222', order: 1, createdAt: 1 },
]

beforeEach(() => {
  captured.radios = []
  captured.actions = []
  captured.labels = []
})

describe('Session menu', () => {
  it('separates session radio values from ordinary actions without literal ellipses', () => {
    const onSelect = vi.fn()
    const markup = renderToStaticMarkup(<SessionSelector sessions={sessions} session={sessions[0]} onSelect={onSelect} />)
    expect(captured.root?.modal).toBe(false)
    expect(captured.radioGroup?.value).toBe(sessions[0].id)
    expect(captured.radios.map((item) => item.value)).toEqual(sessions.map((session) => session.id))
    expect(captured.radios[0].title).toBe(sessions[0].name)
    expect(captured.trigger?.title).toBe(sessions[0].name)
    expect(markup).toContain('Sessions')
    expect(markup).toContain('Actions')
    expect(markup).toContain('New session')
    expect(markup).toContain('Rename session')
    expect(markup).toContain('Delete session')
    expect(markup).not.toContain('…')
    expect(markup).not.toContain('+ New')
    captured.radioGroup?.onValueChange?.('action:create')
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('action:create')
    onSelect.mockClear()
    for (const item of captured.actions) item.onSelect?.(new Event('select'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it.each([
    { selected: sessions[0], list: sessions, renameDisabled: false, deleteDisabled: false },
    { selected: sessions[0], list: sessions.slice(0, 1), renameDisabled: false, deleteDisabled: true },
    { selected: null, list: sessions, renameDisabled: true, deleteDisabled: true },
  ])('disables only unavailable actions with $list.length sessions and selected=$selected', ({ selected, list, renameDisabled, deleteDisabled }) => {
    renderToStaticMarkup(<SessionSelector sessions={list} session={selected} onSelect={vi.fn()} />)
    expect(captured.actions[0].disabled).toBeUndefined()
    expect(captured.actions[1].disabled).toBe(renameDisabled)
    expect(captured.actions[2].disabled).toBe(deleteDisabled)
    expect(captured.actions[2].variant).toBe('destructive')
  })

  it('offers move and merge only when another session has the same event', () => {
    renderToStaticMarkup(<SessionSelector sessions={sessions} session={sessions[0]} onSelect={vi.fn()} />)
    expect(captured.actions.slice(3).map((item) => item.disabled)).toEqual([true, false, true])
    captured.actions = []
    const sameEvent = [...sessions, { ...sessions[0], id: 'same-event' }]
    renderToStaticMarkup(<SessionSelector sessions={sameEvent} session={sameEvent[0]} onSelect={vi.fn()} />)
    expect(captured.actions.slice(3).map((item) => item.disabled)).toEqual([false, false, false])
  })

  it.each([true, false])('requires merge confirmation and changes only the still-active source (active=%s)', async (stillActive) => {
    const originalId = useSettings.getState().currentSessionId
    const target = { ...sessions[0], id: 'same-event', name: 'Destination' }
    const onSelect = vi.fn()
    vi.mocked(updateSessionSolves).mockReset().mockResolvedValue(target)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const host = document.body.appendChild(document.createElement('div'))
    const root = createRoot(host)
    try {
      useSettings.setState({ currentSessionId: sessions[0].id })
      await act(async () => root.render(<SessionSelector sessions={[...sessions, target]} session={sessions[0]} onSelect={onSelect} />))
      await act(async () => captured.actions[5].onSelect?.(new Event('select')))
      const dialog = document.querySelector('[role="dialog"]')!
      const destination = dialog.querySelector('select')!
      const submit = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!
      expect([...destination.options].map((option) => option.value)).toEqual(['', target.id])
      expect(submit.disabled).toBe(true)
      await act(async () => { destination.value = target.id; destination.dispatchEvent(new Event('change', { bubbles: true })) })
      expect(submit.disabled).toBe(true)
      expect(updateSessionSolves).not.toHaveBeenCalled()
      await act(async () => dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
      expect(submit.disabled).toBe(false)
      if (!stillActive) useSettings.setState({ currentSessionId: sessions[1].id })
      await act(async () => submit.click())
      expect(updateSessionSolves).toHaveBeenCalledExactlyOnceWith(sessions[0].id, { kind: 'merge', destinationId: target.id, confirmed: true })
      expect(onSelect.mock.calls).toEqual(stillActive ? [[target.id]] : [])
    } finally {
      await act(async () => root.unmount())
      host.remove()
      useSettings.setState({ currentSessionId: originalId })
      vi.unstubAllGlobals()
    }
  })

  it.each([2, 30])('caps the entire %i-session menu with one scroll area including actions', (count) => {
    const list = Array.from({ length: count }, (_, index) => ({ ...sessions[0], id: `session-${index}` }))
    const markup = renderToStaticMarkup(<SessionSelector sessions={list} session={list[0]} onSelect={vi.fn()} />)
    expect(captured.radioGroup?.className).toBeUndefined()
    expect(captured.actionGroup?.className).toBeUndefined()
    expect(captured.content?.className).toContain('flex-col overflow-hidden p-0')
    expect(captured.content?.style?.overflow).toBe('hidden')
    expect(captured.content?.style?.overflowY).toBeUndefined()
    expect(markup.match(/data-slot="session-menu-viewport"/g)).toHaveLength(1)
    expect(markup).toContain('overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] [&amp;::-webkit-scrollbar]:hidden')
    expect(markup.indexOf('data-slot="session-menu-viewport"')).toBeLessThan(markup.indexOf('Actions'))
    expect(markup.indexOf('Delete session')).toBeLessThan(markup.indexOf('Sessions'))
    expect(markup.indexOf('Sessions')).toBeLessThan(markup.lastIndexOf('A long session name'))
    expect(markup).not.toContain('aria-label="Scroll up"')
    expect(markup).not.toContain('aria-label="Scroll down"')
    expect(captured.content?.style?.width).toBe('min(220px, calc(100vw - 24px))')
    expect(captured.content?.style?.maxHeight).toBe('min(240px, var(--radix-dropdown-menu-content-available-height))')
    expect(captured.content?.style?.animation).toBeUndefined()
  })

  it('leaves row sizing and typography to shared primitives and CSS', () => {
    renderToStaticMarkup(<SessionSelector sessions={sessions} session={sessions[0]} onSelect={vi.fn()} />)
    expect(captured.trigger?.className).toBe('navbar-dropdown-trigger pointer-coarse:min-h-11')
    expect(captured.trigger?.style?.height).toBeUndefined()
    expect(captured.trigger?.style?.fontSize).toBeUndefined()
    for (const item of captured.radios) {
      expect(item.className).toBeUndefined()
    }
    for (const item of [...captured.radios, ...captured.actions, ...captured.labels]) {
      expect(item.className ?? '').not.toMatch(/min-h-8|text-\[|truncate/)
    }
    expect(captured.labels.map((label) => label.className)).toEqual([undefined, undefined])
    expect(captured.actions.map((item) => item.className)).toEqual([undefined, undefined, 'text-destructive/80', undefined, undefined, undefined])
  })

  it('keeps source spacing contracts aligned across Session, Navbar and Tools menus', () => {
    const shared = resolve(import.meta.dirname, '../../../../../packages/shared/src')
    const select = readFileSync(resolve(shared, 'components/ui/select.tsx'), 'utf8')
    const menu = readFileSync(resolve(shared, 'components/ui/dropdown-menu.tsx'), 'utf8')
    const navbar = readFileSync(resolve(shared, 'components/NavbarDropdown.tsx'), 'utf8')
    const session = readFileSync(resolve(import.meta.dirname, 'SessionSelector.tsx'), 'utf8')
    const tools = readFileSync(resolve(import.meta.dirname, 'TimerActionsMenu.tsx'), 'utf8')
    const styles = readFileSync(resolve(shared, 'index.css'), 'utf8')
    const classesFor = (source: string, slot: string) => {
      const classes = source.slice(source.indexOf(`data-slot="${slot}"`)).match(/className=\{cn\(\s*"([^"]+)"/)?.[1]
      expect(classes, slot).toBeDefined()
      return classes!.split(' ')
    }

    // These are source-level contracts, not browser/computed-style assertions.
    expect(navbar).toContain('<SelectGroup key={group ?? \'\'} className="p-0">')
    expect(navbar).toContain('[&_[data-position=popper]]:p-1')
    expect(navbar).not.toContain('!pr-9')
    expect(classesFor(menu, 'dropdown-menu-content')).toContain('p-1')
    expect(tools.slice(tools.indexOf('<DropdownMenuContent'), tools.indexOf('<DropdownMenuGroup>'))).not.toContain('className=')
    const selectableSlots = [
      classesFor(select, 'select-item'),
      classesFor(menu, 'dropdown-menu-radio-item'),
      classesFor(menu, 'dropdown-menu-checkbox-item'),
    ]
    for (const classes of selectableSlots) {
      expect(classes).toEqual(expect.arrayContaining(['py-1', 'pl-1.5', 'pr-8', 'text-sm']))
    }
    expect(classesFor(menu, 'dropdown-menu-item')).toEqual(expect.arrayContaining(['px-1.5', 'py-1', 'text-sm']))
    for (const source of [select, menu]) {
      expect(source).toContain('absolute right-2')
    }
    expect(session).toContain('min-w-0 flex-1 truncate')
    expect(navbar).toContain('[&>span:last-child]:flex-1')
    for (const [source, slot] of [[select, 'select-label'], [menu, 'dropdown-menu-label']] as const) {
      expect(classesFor(source, slot)).toEqual(expect.arrayContaining(['px-1.5', 'py-1', 'text-xs']))
    }
    expect(navbar).toContain('truncate font-medium')
    for (const [source, slot] of [[select, 'select-separator'], [menu, 'dropdown-menu-separator']] as const) {
      expect(classesFor(source, slot)).toEqual(expect.arrayContaining(['-mx-1', 'my-1', 'h-px']))
    }
    for (const slot of ['select-scroll-up-button', 'select-scroll-down-button']) {
      expect(classesFor(select, slot)).toEqual(expect.arrayContaining(['py-1', "[&_svg:not([class*='size-'])]:size-4"]))
    }
    expect(session).toContain("bg-popover py-1 [&_svg:not([class*='size-'])]:size-4")
    const rowRule = styles.match(/\[data-slot='select-item'\][^{]+\{ min-height: 36px; \}/)?.[0]
    const touchRule = styles.match(/@media \(pointer: coarse\) \{\s*(\[data-slot='select-trigger'\][^{]+\{ min-height: 44px;)/)?.[1]
    for (const slot of ['select-item', 'dropdown-menu-item', 'dropdown-menu-checkbox-item', 'dropdown-menu-radio-item']) {
      expect(rowRule).toContain(`[data-slot='${slot}']`)
      expect(touchRule).toContain(`[data-slot='${slot}']`)
    }
  })

  it('isolates trigger and content keyboard events without preventing Radix activation', () => {
    renderToStaticMarkup(<SessionSelector sessions={sessions} session={sessions[0]} onSelect={vi.fn()} />)
    for (const props of [captured.trigger, captured.content]) {
      for (const handler of ['onKeyDown', 'onKeyUp'] as const) {
        const event = { stopPropagation: vi.fn(), preventDefault: vi.fn() }
        props?.[handler]?.(event as unknown as KeyboardEvent<HTMLButtonElement> & KeyboardEvent<HTMLDivElement>)
        expect(event.stopPropagation).toHaveBeenCalledOnce()
        expect(event.preventDefault).not.toHaveBeenCalled()
      }
    }
  })
})
