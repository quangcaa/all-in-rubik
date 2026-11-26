import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { captured } = vi.hoisted(() => ({ captured: { trigger: undefined as ComponentProps<'button'> | undefined } }))
vi.mock('../../components/ui/button', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../components/ui/button')>()
  return { ...actual, Button: (props: ComponentProps<typeof actual.Button>) => {
    if (props['aria-label'] === 'Timer actions') captured.trigger = props
    return <actual.Button {...props} />
  } }
})

import { TimerActionsMenu } from './TimerActionsMenu'

afterEach(() => { vi.unstubAllGlobals(); captured.trigger = undefined })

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
