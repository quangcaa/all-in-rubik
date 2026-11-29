import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import page from '../../features/timer/TimerPage.tsx?raw'
import layout from './Layout.tsx?raw'
import { TimerWorkspace } from '../../features/timer/TimerWorkspace'
import { ScrambleBar } from '../../features/timer/ScrambleBar'

const storage = vi.hoisted(() => {
  const data = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  vi.stubGlobal('window', { localStorage })
  return data
})
const { useFocusMode } = await import('./focusMode')

describe('manual timer focus', () => {
  beforeEach(() => {
    storage.clear()
    useFocusMode.setState({ focus: false, manualFocus: false })
  })

  it('keeps manual focus enabled when automatic timer focus ends', () => {
    const { setFocus, setManualFocus } = useFocusMode.getState()
    setManualFocus(true)
    setFocus(true)
    setFocus(false)
    expect(useFocusMode.getState()).toMatchObject({ focus: false, manualFocus: true })
    setManualFocus(false)
    expect(useFocusMode.getState().manualFocus).toBe(false)
  })

  it('persists only the manual choice, not a running timer', async () => {
    const { setFocus, setManualFocus } = useFocusMode.getState()
    setManualFocus(true)
    setFocus(true)
    const saved = storage.get('air-focus-mode')!
    expect(JSON.parse(saved).state).toEqual({ manualFocus: true })
    useFocusMode.setState({ focus: false, manualFocus: false })
    storage.set('air-focus-mode', saved)
    await useFocusMode.persist.rehydrate()
    expect(useFocusMode.getState()).toMatchObject({ focus: false, manualFocus: true })
  })

  it('groups scramble and timer without removing hardware or mounted docks', () => {
    const markup = renderToStaticMarkup(createElement(TimerWorkspace, {
      active: false, focused: true,
      widgets: { timer: 'Connected smart timer', scramble: 'R U', history: 'Solves', stats: 'Statistics', preview: 'Preview' },
    }))
    expect(markup).toContain('cube-desk-focused')
    expect(markup).toContain('<div class="cube-desk-main"><section class="cube-desk-scramble"')
    expect(markup).toContain('Connected smart timer')
    expect(markup).toContain('class="cube-desk-panels" inert=""')
    expect(markup).toContain('Solves')
  })

  const renderScramble = (focused: boolean, error?: string) => renderToStaticMarkup(createElement(ScrambleBar, {
    scramble: 'R U', loading: false, focused, error, fontSize: 20, canPrev: true,
    onPrev: vi.fn(), onNext: vi.fn(), onSetCustom: vi.fn(),
  }))

  it('keeps scramble text but hides its normal toolbar in focus, restoring it outside focus', () => {
    const focused = renderScramble(true)
    expect(focused).toContain('R')
    expect(focused).toContain('U')
    expect(focused).not.toContain('<button')
    for (const label of ['Previous scramble', 'Next scramble', 'Copy scramble', 'Edit scramble']) {
      expect(renderScramble(false)).toContain(`aria-label="${label}"`)
    }
  })

  it('leaves a retry available if scramble generation fails in focus', () => {
    const markup = renderScramble(true, 'Could not generate scramble')
    expect(markup).toContain('role="alert"')
    expect(markup).toContain('aria-label="Next scramble"')
    expect(markup).not.toContain('aria-label="Edit scramble"')
  })

  it('keeps an accessible exit independent of fullscreen and the existing logo size', () => {
    expect(page).toContain('hidden={manualFocus}')
    expect(page).toContain('aria-label="Exit focus mode"')
    expect(page).toContain('onClick={() => setManualFocus(false)}')
    expect(layout).toContain('className="h-8 w-8"')
    expect(page).not.toContain('requestFullscreen')
  })
})
