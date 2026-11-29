// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Layout } from './Layout'
import { useFocusMode } from './focusMode'
import { useModalCount } from '../Modal'

let host: HTMLDivElement
let root: Root
const toggle = () => host.querySelector<HTMLButtonElement>('#timer-navigation-toggle')!
const navigation = () => host.querySelector<HTMLElement>('#timer-navigation')!
const shell = () => host.querySelector<HTMLElement>('.timer-shell')!
async function clickToggle() {
  await act(async () => { toggle().click() })
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  useFocusMode.setState({ focus: false, manualFocus: false })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<MemoryRouter><Layout><div className="timer-page"><header className="timer-page-header"><div className="timer-brand-slot" /></header><button>Timer content</button></div></Layout></MemoryRouter>)
  })
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  host.remove()
  useFocusMode.setState({ focus: false, manualFocus: false })
  vi.unstubAllGlobals()
})

describe('Timer docked navigation', () => {
  it('keeps one stable brand toggle and interactive timer content without a modal', async () => {
    const brand = toggle()
    const parent = brand.parentElement
    expect(brand.getAttribute('aria-expanded')).toBe('false')
    expect(brand.getAttribute('aria-controls')).toBe(navigation().id)
    expect(navigation().hasAttribute('inert')).toBe(true)
    await clickToggle()
    expect(toggle()).toBe(brand)
    expect(toggle().parentElement).toBe(parent)
    expect(host.querySelectorAll('.timer-platform-brand')).toHaveLength(1)
    expect(shell().dataset.navigationOpen).toBe('true')
    expect(brand.getAttribute('aria-expanded')).toBe('true')
    expect(navigation().hasAttribute('inert')).toBe(false)
    expect(host.querySelector('main')?.hasAttribute('inert')).toBe(false)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(useModalCount.getState().count).toBe(0)
    await clickToggle()
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(toggle()).toBe(brand)
  })

  it('closes with Escape and returns focus from navigation to the same toggle', async () => {
    await clickToggle()
    const link = navigation().querySelector<HTMLAnchorElement>('a')!
    link.focus()
    await act(async () => { link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(document.activeElement).toBe(toggle())
    await clickToggle()
    await act(async () => { toggle().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    expect(shell().dataset.navigationOpen).toBe('false')
  })

  it('isolates navigation and brand keyboard events from timer shortcuts', async () => {
    await clickToggle()
    const listener = vi.fn()
    window.addEventListener('keydown', listener)
    window.addEventListener('keyup', listener)
    try {
      for (const target of [toggle(), navigation().querySelector('a')!]) {
        for (const type of ['keydown', 'keyup']) {
          target.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true }))
        }
      }
      expect(listener).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', listener)
      window.removeEventListener('keyup', listener)
    }
  })

  it.each(['focus', 'manualFocus'] as const)('hides and resets navigation during %s', async (field) => {
    await clickToggle()
    await act(async () => { useFocusMode.setState({ [field]: true }) })
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(toggle().parentElement?.hidden).toBe(true)
    expect(navigation().hasAttribute('inert')).toBe(true)
    await act(async () => { useFocusMode.setState({ [field]: false }) })
    expect(toggle().parentElement?.hidden).toBe(false)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(shell().dataset.navigationOpen).toBe('false')
  })
})
