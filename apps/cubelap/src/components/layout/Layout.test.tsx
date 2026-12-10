// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Layout } from './Layout'
import { useFocusMode } from './focusMode'
import { useModalCount } from '@rubik/shared/components/Modal'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'

let host: HTMLDivElement
let root: Root
const toggle = () => host.querySelector<HTMLButtonElement>('#timer-navigation-toggle')!
const navigation = () => host.querySelector<HTMLElement>('#timer-navigation')!
const shell = () => host.querySelector<HTMLElement>('.timer-shell')!
const timerHeader = () => host.querySelector<HTMLElement>('.timer-site-nav')!
const timerLinks = () => [...timerHeader().querySelectorAll<HTMLAnchorElement>('.timer-site-links a')]
async function clickToggle() {
  await act(async () => { toggle().click() })
}

function RoutedLayout() {
  const location = useLocation()
  return (
    <Layout>
      <Routes>
        <Route path="*" element={<div data-page={location.pathname}><Link to="/stats">Statistics</Link></div>} />
      </Routes>
    </Layout>
  )
}

async function renderRoute(path: string) {
  await act(async () => {
    root.render(<MemoryRouter key={path} initialEntries={[path]}><RoutedLayout /></MemoryRouter>)
  })
}

async function navigateTo(path: string) {
  await act(async () => { navigation().querySelector<HTMLAnchorElement>(`a[href="${path}"]`)!.click() })
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  useSettings.setState({ ...DEFAULT_SETTINGS })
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
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('Timer home navigation', () => {
  it('shows static CubeLap branding and only direct Statistics and Settings links', async () => {
    await renderRoute('/?source=timer')
    expect(shell().classList.contains('app-shell--timer')).toBe(true)
    expect(timerHeader().hidden).toBe(false)
    const brand = timerHeader().querySelector('.timer-site-brand')!
    expect(brand.textContent).toBe('CubeLap')
    expect(brand.querySelector('a, button, [tabindex]')).toBeNull()
    expect([...timerHeader().querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Statistics', '/stats'], ['Settings', '/settings'],
    ])
    expect(toggle()).toBeNull()
    expect(navigation()).toBeNull()
    expect(shell().dataset.navigationOpen).toBe('false')
  })

  it.each(['/stats', '/settings'])('navigates directly to %s', async (path) => {
    await renderRoute('/')
    const originalShell = shell()
    await act(async () => { timerLinks().find((link) => link.getAttribute('href') === path)!.click() })
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe(path)
    expect(shell()).toBe(originalShell)
    expect(shell().classList.contains('app-shell--timer')).toBe(false)
    expect(timerHeader()).toBeNull()
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(navigation().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(path)
  })

  it.each(['focus', 'manualFocus'] as const)('hides the compact header during %s and restores it afterward', async (field) => {
    await act(async () => { useFocusMode.setState({ [field]: true }) })
    expect(timerHeader().hidden).toBe(true)
    expect(host.querySelector('main')?.hasAttribute('inert')).toBe(false)
    expect(host.querySelector('main button')?.textContent).toBe('Timer content')
    await act(async () => { useFocusMode.setState({ [field]: false }) })
    expect(timerHeader().hidden).toBe(false)
  })

  it('isolates keyboard shortcuts from both links without preventing native link activation', () => {
    const listener = vi.fn()
    window.addEventListener('keydown', listener)
    window.addEventListener('keyup', listener)
    try {
      for (const link of timerLinks()) {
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

describe('Unified docked navigation outside the timer', () => {
  it.each(['/settings', '/stats', '/trainer'])('starts hidden on %s regardless of legacy sidebar preference', async (path) => {
    localStorage.setItem('air-rail-collapsed', '0')
    await renderRoute(path)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(navigation().getAttribute('aria-hidden')).toBe('true')
    expect(navigation().hasAttribute('inert')).toBe(true)
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(host.querySelectorAll('aside')).toHaveLength(1)
    expect(host.querySelector('.timer-product-brand')?.textContent).toBe(path === '/trainer' ? 'Trainer' : 'CubeLap')
    expect(host.querySelector('main')?.classList.contains('timer-shell-main-page')).toBe(true)
    expect(navigation().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(path)
    expect(localStorage.getItem('air-rail-collapsed')).toBe('0')
  })

  it('preserves the same shell, toggle, sidebar and desktop expanded state across non-timer routes', async () => {
    vi.stubGlobal('matchMedia', (query: string) => Object.assign(new EventTarget(), { matches: false, media: query }))
    await renderRoute('/settings')
    const brand = toggle()
    const sidebar = navigation()
    const originalShell = shell()
    await clickToggle()
    for (const path of ['/stats', '/trainer', '/settings']) {
      await navigateTo(path)
      expect(toggle()).toBe(brand)
      expect(navigation()).toBe(sidebar)
      expect(shell()).toBe(originalShell)
      expect(shell().dataset.navigationOpen).toBe('true')
      expect(toggle().getAttribute('aria-expanded')).toBe('true')
      expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe(path)
      expect(navigation().querySelectorAll('a[aria-current="page"]')).toHaveLength(1)
      expect(navigation().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(path)
    }
    await clickToggle()
    await act(async () => { host.querySelector<HTMLAnchorElement>('main a')!.click() })
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(toggle()).toBe(brand)
    expect(navigation().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/stats')
  })

  it('offers Learn as an external CubeLore link without marking it active', async () => {
    vi.stubEnv('VITE_CUBELORE_URL', 'https://lore.example/')
    await renderRoute('/settings')
    await clickToggle()
    const learn = navigation().querySelector('a[href="https://lore.example/learn"]')
    expect(learn?.textContent).toBe('Learn on CubeLore')
    expect(learn?.hasAttribute('aria-current')).toBe(false)
    expect(navigation().querySelector('a[href="/learn"]')).toBeNull()
  })

  it('lists Trainer immediately after Timer, including when opening a case directly', async () => {
    await renderRoute('/trainer?case=pll-aa')
    expect(host.querySelector('.timer-product-brand')?.textContent).toBe('Trainer')
    expect(toggle().getAttribute('aria-label')).toBe('CubeLap — Open navigation')
    await clickToggle()
    expect(host.querySelector('.timer-product-brand')?.textContent).toBe('CubeLap')
    const timer = navigation().querySelector('a[href="/"]')!
    const trainer = navigation().querySelector('a[href="/trainer"]')!
    expect(timer.textContent).toBe('Timer')
    expect(timer.nextElementSibling).toBe(trainer)
    expect(trainer.textContent).toBe('Trainer')
    expect(trainer.getAttribute('aria-current')).toBe('page')
  })

  it('closes the mobile overlay when choosing a page without replacing the toggle', async () => {
    vi.stubGlobal('matchMedia', (query: string) => Object.assign(new EventTarget(), { matches: query === '(max-width: 767px)', media: query }))
    await renderRoute('/settings')
    const brand = toggle()
    await clickToggle()
    navigation().querySelector<HTMLAnchorElement>('a[href="/trainer"]')!.focus()
    await navigateTo('/trainer')
    expect(host.querySelector('[data-page]')?.getAttribute('data-page')).toBe('/trainer')
    expect(document.activeElement).toBe(brand)
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(navigation().hasAttribute('inert')).toBe(true)
    expect(toggle()).toBe(brand)
  })

  it.each(['focus', 'manualFocus'] as const)('ignores stale %s outside the timer and scopes it again on return', async (field) => {
    await act(async () => { useFocusMode.setState({ [field]: true }) })
    await renderRoute('/settings')
    expect(toggle().parentElement?.hidden).toBe(false)
    await clickToggle()
    for (const path of ['/stats', '/trainer']) {
      await navigateTo(path)
      expect(toggle().parentElement?.hidden).toBe(false)
      expect(shell().dataset.navigationOpen).toBe('true')
      expect(navigation().hasAttribute('inert')).toBe(false)
    }
    await navigateTo('/')
    expect(timerHeader().hidden).toBe(true)
    expect(toggle()).toBeNull()
    expect(navigation()).toBeNull()
    expect(shell().dataset.navigationOpen).toBe('false')
    await act(async () => { useFocusMode.setState({ [field]: false }) })
    expect(timerHeader().hidden).toBe(false)
    expect(host.querySelector('main')?.classList.contains('timer-shell-main-page')).toBe(false)
    await act(async () => { timerLinks()[0].click() })
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
  })

  it.each(['/settings', '/stats', '/trainer'])('supports Escape outside the timer on %s', async (path) => {
    await renderRoute(path)
    await clickToggle()
    const link = navigation().querySelector<HTMLAnchorElement>('a')!
    link.focus()
    await act(async () => { link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    expect(shell().dataset.navigationOpen).toBe('false')
    expect(document.activeElement).toBe(toggle())
  })

  it('toggles the resolved system theme and keeps explicit light/dark shortcuts usable', async () => {
    const media = new EventTarget() as EventTarget & { matches: boolean }
    media.matches = true
    vi.stubGlobal('matchMedia', () => media)
    await act(async () => {
      useSettings.getState().set('theme', 'system')
      root.render(<MemoryRouter key="theme" initialEntries={['/settings']}><Layout><div /></Layout></MemoryRouter>)
    })
    const themeButton = () => navigation().querySelector<HTMLButtonElement>('button[title^="Switch to"]')!
    expect(themeButton().title).toBe('Switch to light theme')
    await act(async () => { media.matches = false; media.dispatchEvent(new Event('change')) })
    expect(themeButton().title).toBe('Switch to dark theme')
    await act(async () => { media.matches = true; media.dispatchEvent(new Event('change')) })
    expect(themeButton().getAttribute('aria-label')).toBe('Switch to light theme')
    expect(themeButton().textContent).toBe('')
    const settingsLink = navigation().querySelector<HTMLAnchorElement>('a[href="/settings"]')!
    expect(settingsLink.getAttribute('aria-label')).toBe('Settings')
    expect(settingsLink.textContent).toBe('')
    for (const control of [settingsLink, themeButton()]) {
      expect(control.className).toContain('icon-action')
      expect(control.className).toContain('h-11 w-11')
      expect(control.className).not.toMatch(/hover:(?:bg|border|ring)/)
    }
    expect(settingsLink.parentElement?.className).not.toContain('border-t')
    await act(async () => { themeButton().click() })
    expect(useSettings.getState().theme).toBe('light')
    await act(async () => { themeButton().click() })
    expect(useSettings.getState().theme).toBe('dark')
    await act(async () => { themeButton().click() })
    expect(useSettings.getState().theme).toBe('light')
  })

  it('keeps one stable brand toggle and interactive page content without a modal', async () => {
    await renderRoute('/stats')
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
    await renderRoute('/stats')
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

  it('isolates drawer and brand keyboard events from global shortcuts', async () => {
    await renderRoute('/stats')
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

  it('removes the open drawer when returning home and does not reopen it on departure', async () => {
    await renderRoute('/trainer')
    await clickToggle()
    await navigateTo('/')
    expect(timerHeader().hidden).toBe(false)
    expect(navigation()).toBeNull()
    expect(shell().dataset.navigationOpen).toBe('false')
    await act(async () => { timerLinks()[1].click() })
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(navigation().hasAttribute('inert')).toBe(true)
  })
})
