import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { captured } = vi.hoisted(() => ({ captured: {
  trigger: undefined as ComponentProps<'button'> | undefined,
  content: undefined as ComponentProps<typeof import('../../components/ui/dropdown-menu').DropdownMenuContent> | undefined,
} }))
vi.mock('../../components/ui/button', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../components/ui/button')>()
  return { ...actual, Button: (props: ComponentProps<typeof actual.Button>) => {
    if (props['aria-label'] === 'Timer actions') captured.trigger = props
    return <actual.Button {...props} />
  } }
})
vi.mock('../../components/ui/dropdown-menu', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../components/ui/dropdown-menu')>()
  return { ...actual, DropdownMenuContent: (props: ComponentProps<typeof actual.DropdownMenuContent>) => {
    captured.content = props
    return <actual.DropdownMenuContent {...props} />
  } }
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
  captured.trigger = undefined
  captured.content = undefined
  useFocusMode.setState({ focus: false, manualFocus: false })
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
