// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { DEFAULT_SETTINGS, useSettings } from './store/settings'

vi.mock('./components/layout/Layout', () => ({ Layout: ({ children }: { children: ReactNode }) => children }))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  document.documentElement.className = ''
  document.documentElement.removeAttribute('style')
})
it('follows system changes, applies appearance tokens and restores defaults', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const media = new EventTarget() as EventTarget & { matches: boolean }
  media.matches = true
  vi.stubGlobal('matchMedia', () => media)
  useSettings.setState({ ...DEFAULT_SETTINGS, theme: 'system', accentColor: '#2563eb', backgroundColor: '#123456', timerFont: 'mono' })
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => { root.render(<MemoryRouter initialEntries={['/missing']}><App /></MemoryRouter>) })
  const html = document.documentElement
  expect(html.classList.contains('dark')).toBe(true)
  expect(html.style.getPropertyValue('--color-brand')).toBe('#2563eb')
  expect(html.style.getPropertyValue('--app-bg')).toBe('#123456')
  expect(html.style.getPropertyValue('--preferred-timer-font')).toBe('var(--font-mono)')
  await act(async () => { media.matches = false; media.dispatchEvent(new Event('change')) })
  expect(html.classList.contains('dark')).toBe(false)
  await act(async () => { useSettings.getState().set('theme', 'dark') })
  await act(async () => { media.dispatchEvent(new Event('change')) })
  expect(html.classList.contains('dark')).toBe(true)
  await act(async () => { useSettings.getState().reset() })
  expect(html.style.getPropertyValue('--color-brand')).toBe('')
  expect(html.style.getPropertyValue('--app-bg')).toBe('')
  expect(html.style.getPropertyValue('--preferred-timer-font')).toBe('var(--font-timer)')
  await act(async () => { root.unmount() })
  media.matches = false
  media.dispatchEvent(new Event('change'))
  expect(html.classList.contains('dark')).toBe(true)
})

it.each([
  ['/learn', 'http://localhost:5174'],
  ['/learn/oll/oll-01?mode=review&tag=a%2Fb#repeat', 'https://lore.example'],
])('replaces legacy navigation from %s and keeps a matching fallback link', async (path, origin) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_CUBELORE_URL', path === '/learn' ? '' : `${origin}/`)
  const replace = vi.spyOn(window.location, 'replace').mockImplementation(() => { throw new Error('Navigation blocked') })
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => { root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>) })
    expect(replace).toHaveBeenCalledExactlyOnceWith(`${origin}${path}`)
    expect(container.querySelector('a')?.getAttribute('href')).toBe(`${origin}${path}`)
  } finally {
    await act(async () => root.unmount())
  }
})

it('does not reload a legacy route when the CubeLore override points back to CubeLap', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubEnv('VITE_CUBELORE_URL', window.location.origin)
  const replace = vi.spyOn(window.location, 'replace')
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => { root.render(<MemoryRouter initialEntries={['/learn']}><App /></MemoryRouter>) })
    expect(replace).not.toHaveBeenCalled()
    expect(container.querySelector('a')?.textContent).toBe('Continue to CubeLore')
  } finally {
    await act(async () => root.unmount())
  }
})

it('shows the not-found page for the former CubeLap statistics route', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => { root.render(<MemoryRouter initialEntries={['/stats']}><App /></MemoryRouter>) })
    expect(container.textContent).toContain('404')
    expect(container.querySelector('h1')?.textContent).toBe('Page not found.')
    expect(container.querySelector('a[href="/"]')?.textContent).toBe('Open timer')
  } finally {
    await act(async () => root.unmount())
  }
})

it('links to CubeLore production instead of accepting a non-HTTP override', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubEnv('DEV', false)
  vi.stubEnv('VITE_CUBELORE_URL', 'javascript:alert(1)')
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => { root.render(<MemoryRouter initialEntries={['/missing']}><App /></MemoryRouter>) })
    expect(container.querySelector('a[href="/"]')?.textContent).toBe('Open timer')
    expect(container.querySelector('a[href="https://cubelore.app/learn"]')?.textContent).toBe('Formulas on CubeLore')
  } finally {
    await act(async () => root.unmount())
  }
})
