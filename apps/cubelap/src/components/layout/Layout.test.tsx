// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Layout, SiteHeader } from './Layout'
import { useSettingsDialog } from '../../store/settingsDialog'

let host: HTMLDivElement
let root: Root
const shell = () => host.querySelector<HTMLElement>('.timer-shell')!
const header = () => host.querySelector<HTMLElement>('.timer-site-nav')!
const links = () => [...header().querySelectorAll<HTMLAnchorElement>('nav a')]
const activeLinks = () => links().filter((link) => link.getAttribute('aria-current') === 'page')

function RoutedLayout() {
  const { pathname, search, hash } = useLocation()
  return <Layout>
    {pathname === '/' && <SiteHeader><span>Timer controls</span></SiteHeader>}
    <button data-page={`${pathname}${search}${hash}`}>Page content</button>
  </Layout>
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
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  host.remove()
  vi.unstubAllGlobals()
})

const primaryLinks: string[][] = []
const settingsButton = () => header().querySelector<HTMLButtonElement>('nav button[aria-label="Settings"]')

describe('CubeLap compact navigation', () => {
  it.each([
    ['/?source=timer', null],
    ['/stats', null],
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
      isTimer ? [] : [['Timer', '/'], ...primaryLinks],
    )
    expect(activeLinks().map((link) => link.getAttribute('href'))).toEqual(activePath ? [activePath] : [])
    expect(host.querySelector('aside')).toBeNull()
    expect(host.querySelector('main')?.hasAttribute('inert')).toBe(false)
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe(path)
  })

  it('opens Settings as an overlay without leaving the current page', async () => {
    await renderRoute('/trainer')
    const originalShell = shell()
    await act(async () => { settingsButton()!.click() })
    expect(useSettingsDialog.getState().open).toBe(true)
    useSettingsDialog.setState({ open: false })
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe('/trainer')
    expect(shell()).toBe(originalShell)
    expect(host.querySelectorAll('header')).toHaveLength(1)
    await navigateTo('/')
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe('/')
    expect(host.querySelectorAll('header')).toHaveLength(1)
    expect(links()).toHaveLength(0)
  })

  it.each(['/stats', '/trainer'])('isolates keyboard shortcuts at %s without canceling native link actions', async (path) => {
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
