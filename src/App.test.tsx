// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { DEFAULT_SETTINGS, useSettings } from './store/settings'

vi.mock('./components/layout/Layout', () => ({ Layout: () => null }))
afterEach(() => {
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
  await act(async () => { root.render(<App />) })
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
