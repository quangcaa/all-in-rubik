// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Layout } from './Layout'
import { useFocusMode } from './focusMode'

let host: HTMLDivElement
let root: Root
const shell = () => host.querySelector<HTMLElement>('.timer-shell')!
const header = () => host.querySelector<HTMLElement>('.timer-site-nav')!
const links = () => [...header().querySelectorAll<HTMLAnchorElement>('nav a')]
const activeLinks = () => links().filter((link) => link.getAttribute('aria-current') === 'page')

function RoutedLayout() {
  const { pathname, search, hash } = useLocation()
  return <Layout><button data-page={`${pathname}${search}${hash}`}>Page content</button></Layout>
}

async function renderRoute(path: string) {
  await act(async () => {
    root.render(<MemoryRouter key={path} initialEntries={[path]}><RoutedLayout /></MemoryRouter>)
  })
}

async function navigateTo(path: string) {
  await act(async () => { links().find((link) => link.getAttribute('href') === path)!.click() })
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  useFocusMode.setState({ focus: false, manualFocus: false })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  host.remove()
  useFocusMode.setState({ focus: false, manualFocus: false })
  vi.unstubAllGlobals()
})

const primaryLinks = [['Statistics', '/stats'], ['Settings', '/settings']]

describe('CubeLap compact navigation', () => {
  it.each([
    ['/?source=timer', null],
    ['/settings', '/settings'],
    ['/stats', '/stats'],
    ['/trainer?case=pll-aa', null],
    ['/learn/oll/oll-01?mode=review#repeat', null],
    ['/unknown', null],
  ])('shows static branding and direct navigation at %s', async (path, activePath) => {
    await renderRoute(path)
    const isTimer = path.startsWith('/?')
    expect(shell().classList.contains('app-shell--timer')).toBe(isTimer)
    expect(header().hidden).toBe(false)
    const brand = header().querySelector('.timer-site-brand')!
    expect(brand.textContent).toBe('CubeLap')
    expect(brand.querySelector('a, button, [tabindex]')).toBeNull()
    expect(links().map((link) => [link.textContent, link.getAttribute('href')])).toEqual(
      isTimer ? primaryLinks : [['Timer', '/'], ...primaryLinks],
    )
    expect(activeLinks().map((link) => link.getAttribute('href'))).toEqual(activePath ? [activePath] : [])
    expect(host.querySelector('aside')).toBeNull()
    expect(host.querySelector('main')?.hasAttribute('inert')).toBe(false)
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe(path)
  })

  it('preserves the same shell, header and focused links during navigation', async () => {
    await renderRoute('/')
    const originalShell = shell()
    const originalHeader = header()
    for (const path of ['/stats', '/settings']) {
      const link = links().find((entry) => entry.getAttribute('href') === path)!
      link.focus()
      await navigateTo(path)
      expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe(path)
      expect(shell()).toBe(originalShell)
      expect(header()).toBe(originalHeader)
      expect(activeLinks()).toEqual([link])
      expect(document.activeElement).toBe(link)
    }
    await navigateTo('/')
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe('/')
    expect(header()).toBe(originalHeader)
    expect(links()).toHaveLength(2)
  })

  it.each(['focus', 'manualFocus'] as const)('scopes %s to the Timer and restores its header afterward', async (field) => {
    await renderRoute('/settings')
    const originalHeader = header()
    await act(async () => { useFocusMode.setState({ [field]: true }) })
    expect(header().hidden).toBe(false)
    await navigateTo('/stats')
    expect(header().hidden).toBe(false)
    await navigateTo('/')
    expect(header()).toBe(originalHeader)
    expect(header().hidden).toBe(true)
    expect(host.querySelector('main button')?.textContent).toBe('Page content')
    expect(host.querySelector('main')?.hasAttribute('inert')).toBe(false)
    await act(async () => { useFocusMode.setState({ [field]: false }) })
    expect(header().hidden).toBe(false)
  })

  it.each(['/', '/trainer'])('isolates keyboard shortcuts at %s without canceling native link actions', async (path) => {
    await renderRoute(path)
    const listener = vi.fn()
    window.addEventListener('keydown', listener)
    window.addEventListener('keyup', listener)
    try {
      for (const link of links()) {
        link.focus()
        expect(document.activeElement).toBe(link)
        for (const type of ['keydown', 'keyup']) {
          for (const [key, code] of [[' ', 'Space'], ['Enter', 'Enter']]) {
            const event = new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true })
            expect(link.dispatchEvent(event)).toBe(true)
          }
        }
      }
      expect(listener).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', listener)
      window.removeEventListener('keyup', listener)
    }
  })
})
