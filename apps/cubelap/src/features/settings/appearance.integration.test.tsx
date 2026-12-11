// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import TimerPage from '../timer/TimerPage'
import SettingsPage from './SettingsPage'

vi.mock('../timer/useCurrentSession', () => ({ useCurrentSession: () => ({ sessions: [{ id: 'practice', name: 'Practice', event: '333' }], session: { id: 'practice', name: 'Practice', event: '333' }, solves: [], times: [], setCurrent: vi.fn() }) }))
vi.mock('../timer/scramble', () => ({ nextScramble: async () => "R U R' F2" }))
vi.mock('../timer/ScramblePreview', () => ({ ScramblePreview: () => null }))
vi.mock('./DataTools', () => ({ DataTools: () => null }))

let container: HTMLDivElement
let root: Root
const longScramble = Array(70).fill('R U').join(' ')
function AppearanceIntegration() {
  return <MemoryRouter><SettingsPage /><TimerPage /></MemoryRouter>
}
const click = async (selector: string) => { await act(async () => { container.querySelector<HTMLButtonElement>(selector)!.click() }) }
function inputFor(label: string) {
  const node = [...container.querySelectorAll('label')].find((item) => item.textContent === label)!
  return document.getElementById(node.htmlFor) as HTMLInputElement
}
async function change(node: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    const prototype = node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(node, value)
    node.dispatchEvent(new Event('input', { bubbles: true }))
    node.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  useSettings.setState({ ...DEFAULT_SETTINGS })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => { root.render(<AppearanceIntegration />) })
  const appearance = [...container.querySelectorAll('button')].find((node) => node.textContent === 'Appearance')!
  await act(async () => { appearance.click() })
})
afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
  localStorage.clear()
  vi.unstubAllGlobals()
})
it.each([14, 22, 40])('uses the selected %ipx for short/long scramble rendering, editing, rerenders and persistence', async (size) => {
  await change(inputFor('Scramble font size'), String(size))
  const display = () => container.querySelector<HTMLElement>('.cube-desk-scramble .scramble-display p')!
  expect(display().style.fontSize).toBe(`${size}px`)
  expect(container.querySelector<HTMLElement>('.settings-scramble-preview p')!.style.fontSize).toBe(`${size}px`)
  await click('button[aria-label="Edit scramble"]')
  const editor = container.querySelector<HTMLTextAreaElement>('textarea')!
  expect(editor.style.fontSize).toBe(`${size}px`)
  await change(editor, longScramble)
  expect(editor.style.fontSize).toBe(`${size}px`)
  await click('button[aria-label="Save scramble (Enter)"]')
  expect(display().style.fontSize).toBe(`${size}px`)
  expect(display().textContent!.trim().split(/\s+/)).toHaveLength(140)
  await change(inputFor('Scramble font size'), size === 14 ? '40' : '14')
  expect(display().style.fontSize).toBe(size === 14 ? '40px' : '14px')
  await change(inputFor('Scramble font size'), String(size))
  const persisted = localStorage.getItem('air-settings')!
  expect(JSON.parse(persisted).state.scrambleFontSize).toBe(size)
  await act(async () => { useSettings.setState({ scrambleFontSize: size === 14 ? 40 : 14 }) })
  localStorage.setItem('air-settings', persisted)
  await act(async () => { await useSettings.persist.rehydrate() })
  expect(display().style.fontSize).toBe(`${size}px`)
  await click('button[aria-label="Edit scramble"]')
  expect(container.querySelector<HTMLTextAreaElement>('textarea')!.style.fontSize).toBe(`${size}px`)
})
it('updates the real timer preview when the timer size range changes', async () => {
  for (const size of [60, 100, 140]) {
    await change(inputFor('Timer size'), String(size))
    const timer = container.querySelector<HTMLElement>('.settings-timer-preview .timer-digits')!
    expect(timer.textContent).toBe('12.34')
    expect(timer.style.getPropertyValue('--timer-scale')).toBe(String(size / 100))
    expect(timer.style.fontFamily).toContain('--preferred-timer-font')
    expect(timer.style.getPropertyValue('--timer-fit')).toBe('28cqw')
    expect(container.querySelector<HTMLElement>('.cube-desk-clock .timer-digits')!.style.getPropertyValue('--timer-scale')).toBe(String(size / 100))
  }
})
it('does not override the selected scramble size in the workspace CSS cascade', () => {
  const css = readFileSync(resolve(import.meta.dirname, '../../index.css'), 'utf8')
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => selector.includes('.cube-desk-scramble') && /\bp\b/.test(selector))
  expect(rules.length).toBeGreaterThan(0)
  for (const [, , declarations] of rules) expect(declarations).not.toMatch(/font-size\s*:[^;]*!important/)
})
