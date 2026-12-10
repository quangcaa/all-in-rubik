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

describe('Unified docked navigation', () => {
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

  it('preserves the same shell, toggle, sidebar and desktop expanded state across routes', async () => {
    vi.stubGlobal('matchMedia', (query: string) => Object.assign(new EventTarget(), { matches: false, media: query }))
    await renderRoute('/')
    const brand = toggle()
    const sidebar = navigation()
    const originalShell = shell()
    await clickToggle()
    for (const path of ['/settings', '/stats', '/trainer', '/']) {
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
    expect(toggle().parentElement?.hidden).toBe(true)
    expect(navigation().hasAttribute('inert')).toBe(true)
    await act(async () => { useFocusMode.setState({ [field]: false }) })
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelector('main')?.classList.contains('timer-shell-main-page')).toBe(false)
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
      root.render(<MemoryRouter key="theme"><Layout><div /></Layout></MemoryRouter>)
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
