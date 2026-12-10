import { Children, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { captured } = vi.hoisted(() => ({ captured: {
  root: undefined as ComponentProps<typeof import('@rubik/shared/components/ui/dropdown-menu').DropdownMenu> | undefined,
  trigger: undefined as ComponentProps<'button'> | undefined,
  content: undefined as ComponentProps<typeof import('@rubik/shared/components/ui/dropdown-menu').DropdownMenuContent> | undefined,
} }))
vi.mock('@rubik/shared/components/ui/button', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rubik/shared/components/ui/button')>()
  return { ...actual, Button: (props: ComponentProps<typeof actual.Button>) => {
    if (props['aria-label'] === 'Timer actions') captured.trigger = props
    return <actual.Button {...props} />
  } }
})
vi.mock('@rubik/shared/components/ui/dropdown-menu', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rubik/shared/components/ui/dropdown-menu')>()
  return { ...actual,
    DropdownMenu: (props: ComponentProps<typeof actual.DropdownMenu>) => {
      captured.root = props
      return <actual.DropdownMenu {...props} />
    },
    DropdownMenuContent: (props: ComponentProps<typeof actual.DropdownMenuContent>) => {
      captured.content = props
      return <actual.DropdownMenuContent {...props} />
    },
  }
})
vi.mock('../../components/layout/focusMode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../components/layout/focusMode')>()
  return { ...actual, useFocusMode: Object.assign(
    <T,>(selector: (state: ReturnType<typeof actual.useFocusMode.getState>) => T) => selector(actual.useFocusMode.getState()),
    actual.useFocusMode,
  ) }
})

import { useFocusMode } from '../../components/layout/focusMode'
import { TimerActionsMenu } from './TimerActionsMenu'

afterEach(() => {
  vi.unstubAllGlobals()
  captured.root = undefined
  captured.trigger = undefined
  captured.content = undefined
  useFocusMode.setState({ focus: false, manualFocus: false })
})

describe('Timer actions layout transitions', () => {
  it('disables modal scroll locking for the entire menu lifecycle', () => {
    vi.stubGlobal('document', { fullscreenElement: null })
    renderToStaticMarkup(<MemoryRouter><TimerActionsMenu /></MemoryRouter>)
    expect(captured.root?.modal).toBe(false)
  })

  it.each([false, true])('requests fullscreen immediately when fullscreen is %s', async (fullscreen) => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined)
    const exitFullscreen = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('document', { fullscreenElement: fullscreen ? {} : null, documentElement: { requestFullscreen }, exitFullscreen })
    renderToStaticMarkup(<MemoryRouter><TimerActionsMenu /></MemoryRouter>)
    const group = Children.toArray(captured.content?.children)[0] as ReactElement<{ children: ReactNode }>
    const item = Children.toArray(group.props.children)[0] as ReactElement<ComponentProps<typeof import('@rubik/shared/components/ui/dropdown-menu').DropdownMenuCheckboxItem>>
    expect(item.props.checked).toBe(fullscreen)
    item.props.onCheckedChange?.(!fullscreen)
    expect(fullscreen ? exitFullscreen : requestFullscreen).toHaveBeenCalledOnce()
    expect(fullscreen ? requestFullscreen : exitFullscreen).not.toHaveBeenCalled()
    await Promise.resolve()
  })
})

describe('Timer actions keyboard isolation', () => {
  it('stops trigger keydown and keyup without disabling Radix Space activation', () => {
    vi.stubGlobal('document', { fullscreenElement: null })
    const markup = renderToStaticMarkup(<MemoryRouter><TimerActionsMenu /></MemoryRouter>)
    expect(markup).toContain('aria-label="Timer actions"')
    expect(markup).toContain('aria-haspopup="menu"')
    for (const handler of ['onKeyDown', 'onKeyUp'] as const) {
      const event = { key: ' ', code: 'Space', defaultPrevented: false, stopPropagation: vi.fn(), preventDefault: vi.fn() }
      captured.trigger?.[handler]?.(event as unknown as Parameters<NonNullable<ComponentProps<'button'>[typeof handler]>>[0])
      expect(event.stopPropagation).toHaveBeenCalledOnce()
      if (handler === 'onKeyDown') expect(event.preventDefault).toHaveBeenCalledOnce()
    }
  })
})

describe('Timer actions focus mode transition', () => {
  it('hides the portal content only in manual focus without overriding normal animations', () => {
    vi.stubGlobal('document', { fullscreenElement: null })
    for (const manualFocus of [false, true, false]) {
      useFocusMode.setState({ manualFocus })
      renderToStaticMarkup(<MemoryRouter><TimerActionsMenu /></MemoryRouter>)
      expect(captured.content).toBeDefined()
      expect(captured.content?.style?.display).toBe(manualFocus ? 'none' : undefined)
      expect(captured.content?.style?.animation).toBeUndefined()
      expect(captured.content?.style?.animationDuration).toBeUndefined()
      expect(captured.content?.className).toBeUndefined()
      expect(captured.root?.modal).toBe(false)
    }
  })

  it('prevents close autofocus only while the current store has manual focus enabled', () => {
    vi.stubGlobal('document', { fullscreenElement: null })
    renderToStaticMarkup(<MemoryRouter><TimerActionsMenu /></MemoryRouter>)
    const onCloseAutoFocus = captured.content?.onCloseAutoFocus
    expect(onCloseAutoFocus).toBeTypeOf('function')
    for (const manualFocus of [false, true, false]) {
      useFocusMode.setState({ focus: true, manualFocus })
      const event = new Event('closeAutoFocus', { cancelable: true })
      onCloseAutoFocus?.(event)
      expect(event.defaultPrevented).toBe(manualFocus)
    }
  })
})
