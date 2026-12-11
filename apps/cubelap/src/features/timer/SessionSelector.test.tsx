/// <reference types="node" />
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react'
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
  puzzle: { tiles: [] } as { trigger?: ComponentProps<typeof Menu.DropdownMenuTrigger>; content?: ComponentProps<typeof Menu.DropdownMenuContent>; radioGroup?: ComponentProps<typeof Menu.DropdownMenuRadioGroup>; tiles: ComponentProps<typeof Menu.DropdownMenuRadioItem>[] },
} }))

vi.mock('@rubik/shared/components/ui/dropdown-menu', () => {
  const children = ({ children }: { children?: ReactNode }) => <>{children}</>
  return {
    DropdownMenu: (props: ComponentProps<typeof Menu.DropdownMenu>) => { captured.root ??= props; return children(props) },
    DropdownMenuTrigger: (props: ComponentProps<typeof Menu.DropdownMenuTrigger>) => { if (props['aria-label'] === 'Cube type') captured.puzzle.trigger = props; else captured.trigger = props; return <button title={props.title}>{props.children}</button> },
    DropdownMenuContent: (props: ComponentProps<typeof Menu.DropdownMenuContent>) => { if (props['aria-label'] === 'Cube type') captured.puzzle.content = props; else captured.content = props; return children(props) },
    DropdownMenuGroup: (props: ComponentProps<typeof Menu.DropdownMenuGroup>) => { captured.actionGroup = props; return children(props) },
    DropdownMenuLabel: (props: ComponentProps<typeof Menu.DropdownMenuLabel>) => { captured.labels.push(props); return children(props) },
    DropdownMenuSeparator: () => <hr />,
    DropdownMenuRadioGroup: (props: ComponentProps<typeof Menu.DropdownMenuRadioGroup>) => { if (props.className === 'puzzle-grid') captured.puzzle.radioGroup = props; else captured.radioGroup = props; return children(props) },
    DropdownMenuRadioItem: (props: ComponentProps<typeof Menu.DropdownMenuRadioItem>) => { (props.className === 'puzzle-tile' ? captured.puzzle.tiles : captured.radios).push(props); return children(props) },
    DropdownMenuItem: (props: ComponentProps<typeof Menu.DropdownMenuItem>) => { captured.actions.push(props); return children(props) },
  }
})

import { SessionSelector } from './SessionSelector'

const sessions: Session[] = [
  { id: 'action:create', name: 'A long session name to truncate', event: '333', order: 0, createdAt: 0 },
  { id: 'second', name: 'Practice', event: '222', order: 1, createdAt: 1 },
]

beforeEach(() => {
  captured.root = undefined
  captured.puzzle = { tiles: [] }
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
    expect(captured.actionGroup?.['aria-label']).toBe('Session actions')
    expect(captured.actions.map((item) => item['aria-label'])).toEqual(['New session', 'Rename session', 'Delete session'])
    expect(captured.actions.map((item) => item.title)).toEqual(['New session', 'Rename session', 'Delete session'])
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
    expect(captured.actions[0].disabled).toBe(false)
    expect(captured.actions[1].disabled).toBe(renameDisabled)
    expect(captured.actions[2].disabled).toBe(deleteDisabled)
    expect(captured.actions[2].variant).toBe('destructive')
  })

  it.each([2, 30])('caps the entire %i-session menu with one scroll area including actions', (count) => {
    const list = Array.from({ length: count }, (_, index) => ({ ...sessions[0], id: `session-${index}` }))
    const markup = renderToStaticMarkup(<SessionSelector sessions={list} session={list[0]} onSelect={vi.fn()} />)
    expect(captured.radioGroup?.className).toBeUndefined()
    expect(captured.actionGroup?.className).toBe('menu-toolbar')
    expect(captured.content?.className).toContain('flex-col overflow-hidden p-0')
    expect(captured.content?.style?.overflow).toBe('hidden')
    expect(captured.content?.style?.overflowY).toBeUndefined()
    expect(markup.match(/data-slot="session-menu-viewport"/g)).toHaveLength(1)
    expect(markup).toContain('overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] [&amp;::-webkit-scrollbar]:hidden')
    expect(markup.indexOf('data-slot="session-menu-viewport"')).toBeLessThan(markup.indexOf('Sessions'))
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
    for (const item of [...captured.radios, ...captured.labels]) {
      expect(item.className ?? '').not.toMatch(/min-h-8|text-\[|truncate/)
    }
    expect(captured.labels.map((label) => label.className)).toEqual(['min-w-0 flex-1'])
    expect(captured.actions.map((item) => item.className)).toEqual(Array(3).fill('menu-toolbar-action'))
    expect(captured.actions.map((item) => (item as Record<string, unknown>)['data-action'])).toEqual(['create', 'rename', 'delete'])
    expect(captured.actions.map((item) => item.variant)).toEqual(['default', 'default', 'destructive'])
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

  it('picks the puzzle from an icon-only square grid', () => {
    renderToStaticMarkup(<SessionSelector sessions={sessions} session={sessions[1]} onSelect={vi.fn()} />)
    const { trigger, content, radioGroup, tiles } = captured.puzzle
    expect(trigger?.title).toBe('2x2')
    expect(trigger?.className).toContain('puzzle-trigger')
    expect(content?.className).toBe('puzzle-grid-menu')
    expect(radioGroup?.value).toBe('222')
    expect(tiles).toHaveLength(16)
    expect(tiles.map((tile) => tile['aria-label'])).toEqual(tiles.map((tile) => tile.title))
    expect(tiles[0]['aria-label']).toBe('2x2')
    for (const tile of tiles) expect(renderToStaticMarkup(<>{tile.children}</>)).toMatch(/^<svg[^>]*data-puzzle="[^"]+"/)
  })

  it('keeps a legacy saved puzzle selectable at the start of the grid', () => {
    renderToStaticMarkup(<SessionSelector sessions={sessions} session={{ ...sessions[0], event: '333fm' }} onSelect={vi.fn()} />)
    expect(captured.puzzle.tiles).toHaveLength(17)
    expect(captured.puzzle.tiles[0].value).toBe('333fm')
    expect(captured.puzzle.trigger?.title).toBe('3x3 Fewest Moves')
  })

  it('isolates trigger and content keyboard events without preventing Radix activation', () => {
    renderToStaticMarkup(<SessionSelector sessions={sessions} session={sessions[0]} onSelect={vi.fn()} />)
    for (const props of [captured.puzzle.trigger, captured.puzzle.content]) {
      const event = { stopPropagation: vi.fn() }
      props?.onKeyDown?.(event as unknown as KeyboardEvent<HTMLButtonElement> & KeyboardEvent<HTMLDivElement>)
      expect(event.stopPropagation).toHaveBeenCalledOnce()
    }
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
