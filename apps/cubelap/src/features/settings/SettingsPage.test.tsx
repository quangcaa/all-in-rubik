// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, useSettings } from '../../store/settings'
import { downloadJson, exportAll, exportCubeLoreProgress, exportSessionCsTimer } from '../../db/importExport'
import SettingsPage from './SettingsPage'

vi.mock('../../db/importExport', () => ({
  downloadJson: vi.fn(),
  exportAll: vi.fn(async () => ({ app: 'cubelap', version: 1 })),
  exportCubeLoreProgress: vi.fn(async () => ({ app: 'cubelore', version: 1, exportedAt: 0, algProgress: [], academyProgress: [], academyAssessments: [] })),
  exportSessionCsTimer: vi.fn(async () => ({ session1: [] })),
}))
vi.mock('../timer/useCurrentSession', () => ({ useCurrentSession: () => ({ session: { id: 'practice', name: 'Practice' } }) }))
vi.mock('../timer/TimerDisplay', () => ({ TimerDisplay: ({ timerSize }: { timerSize: number }) => <span data-testid="timer-preview">{timerSize}</span> }))

let container: HTMLDivElement
let root: Root

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  useSettings.setState({ ...DEFAULT_SETTINGS, currentSessionId: 'practice' })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => { root.render(<SettingsPage />) })
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function button(text: string) {
  const match = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((node) => node.textContent === text)
  if (!match) throw new Error(`Missing button: ${text}`)
  return match
}

function control<T extends HTMLElement = HTMLElement>(text: string): T {
  const label = Array.from(container.querySelectorAll('label')).find((node) => node.textContent === text)
  const node = label?.htmlFor ? document.getElementById(label.htmlFor) : null
  if (!node) throw new Error(`Missing labelled control: ${text}`)
  return node as T
}

async function click(node: HTMLElement) {
  await act(async () => { node.click() })
}

async function changeInput(label: string, value: string) {
  const input = control<HTMLInputElement>(label)
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  return input
}

async function choose(label: string, option: string) {
  await act(async () => { control(label).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
  const content = document.querySelector<HTMLElement>('[data-slot="select-content"]')!
  expect(content.style.maxHeight).toBe('min(240px, var(--radix-select-content-available-height))')
  const item = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find((node) => node.textContent === option)
  expect(item).toBeDefined()
  await act(async () => {
    item!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
}

describe('Settings controls', () => {
  it('persists timer controls and conditionally shows inspection alerts without erasing their value', async () => {
    expect(control('Input method').getAttribute('role')).toBe('combobox')
    const hint = control('Input method').getAttribute('aria-describedby')!
    expect(document.getElementById(hint)?.textContent).toContain('Connect hardware')
    await choose('Input method', 'Typing')
    expect(useSettings.getState().timerInput).toBe('typing')
    await choose('Time precision', '3 decimal places (0.001s)')
    await choose('While running', 'Whole seconds')
    await changeInput('Hold to start', '450')
    await click(control('Zero out after solve'))
    await click(control('Inspection alerts'))
    await click(control('Enable inspection'))
    expect(container.textContent).not.toContain('Inspection alerts')
    expect(useSettings.getState().inspectionAlerts).toBe(false)
    await click(control('Enable inspection'))
    expect(control('Inspection alerts').getAttribute('aria-checked')).toBe('false')
    expect(useSettings.getState()).toMatchObject({ precision: 3, runningDisplay: 'seconds', holdTime: 450, zeroOutAfterSolve: true })
    expect(JSON.parse(localStorage.getItem('air-settings')!).state.holdTime).toBe(450)
    await click(button('Behavior'))
    await click(control('Confirm before deleting a solve'))
    await click(control('Require a decimal point'))
    expect(useSettings.getState()).toMatchObject({ confirmBeforeDelete: false, manualEntryRequireDecimal: true })
  })

  it('wires extended inspection, stop, appearance and module preferences', async () => {
    await changeInput('Inspection duration', '20')
    await choose('Inspection sound', 'Beep')
    await changeInput('Alert volume', '35')
    await choose('Stop keyboard timer with', 'Space only')
    await choose('Escape key', 'Ignore')
    expect(useSettings.getState()).toMatchObject({ inspectionDuration: 20, inspectionAlertMode: 'beep', audioVolume: 35, stopKey: 'space', escapeAction: 'ignore' })
    await click(button('Appearance'))
    await choose('Theme', 'System')
    await choose('Accent preset', 'Blue')
    await choose('Timer font', 'Monospace')
    await changeInput('Background color', '#123456')
    expect(useSettings.getState()).toMatchObject({ theme: 'system', accentColor: '#2563eb', timerFont: 'mono', backgroundColor: '#123456' })
    await click(button('Reset accent'))
    await click(button('Reset background'))
    expect(useSettings.getState()).toMatchObject({ accentColor: '', backgroundColor: '' })
    await click(button('Modules'))
    expect(control('Module 1').getAttribute('role')).toBe('combobox')
    expect(button('Customize statistics blocks')).toBeDefined()
  })

  it('searches labelled controls across categories and category navigation clears the query', async () => {
    const search = container.querySelector<HTMLInputElement>('[aria-label="Search settings"]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'volume')
      search.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(control('Alert volume')).toBeDefined()
    expect(container.querySelectorAll('.settings-row')).toHaveLength(1)
    await click(button('Appearance'))
    expect(search.value).toBe('')
    expect(control('Theme')).toBeDefined()
  })

  it('allows empty numeric drafts, restores blanks and clamps out-of-range values on blur', async () => {
    const input = await changeInput('Hold to start', '')
    expect(input.value).toBe('')
    expect(useSettings.getState().holdTime).toBe(300)
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })
    expect(input.value).toBe('300')
    await changeInput('Hold to start', '2500')
    expect(input.value).toBe('2500')
    expect(useSettings.getState().holdTime).toBe(300)
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })
    expect(input.value).toBe('2000')
    expect(useSettings.getState().holdTime).toBe(2000)
    await changeInput('Hold to start', '-5')
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })
    expect(useSettings.getState().holdTime).toBe(0)
  })

  it('allows typing inspection durations through temporarily invalid drafts', async () => {
    const input = await changeInput('Inspection duration', '')
    expect(input.value).toBe('')
    expect(useSettings.getState().inspectionDuration).toBe(15)
    await changeInput('Inspection duration', '2')
    expect(input.value).toBe('2')
    expect(useSettings.getState().inspectionDuration).toBe(15)
    await changeInput('Inspection duration', '20')
    expect(useSettings.getState().inspectionDuration).toBe(20)
    await changeInput('Inspection duration', '99')
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })
    expect(input.value).toBe('60')
    expect(useSettings.getState().inspectionDuration).toBe(60)
  })

  it('updates appearance controls and live previews, with independent size resets', async () => {
    await click(button('Appearance'))
    await choose('Theme', 'Light')
    await choose('Scramble preview', 'Off')
    await changeInput('Timer size', '125')
    await changeInput('Scramble font size', '32')
    expect(container.querySelector('[data-testid="timer-preview"]')?.textContent).toBe('125')
    const preview = container.querySelector<HTMLElement>('[aria-label="Scramble text preview"] p')!
    expect(preview.textContent).toContain("R U R' F2")
    expect(preview.style.fontSize).toBe('32px')
    expect(useSettings.getState()).toMatchObject({ theme: 'light', scramblePreview: 'off', timerSize: 125, scrambleFontSize: 32 })
    await click(container.querySelector<HTMLButtonElement>('[aria-label="Reset scramble font size"]')!)
    expect(preview.style.fontSize).toBe(`${DEFAULT_SETTINGS.scrambleFontSize}px`)
    expect(useSettings.getState().timerSize).toBe(125)
    await click(button('Reset size'))
    expect(useSettings.getState().timerSize).toBe(DEFAULT_SETTINGS.timerSize)
    await click(button('Timer'))
    await click(button('Appearance'))
    expect(control('Theme').textContent).toBe('Light')
  })

  it('cancels reset, clears pending confirmation on navigation, and confirms full defaults while keeping the selected session', async () => {
    await act(async () => { useSettings.setState({ holdTime: 500, timerModules: [], statsBlocks: [] }) })
    await click(button('Reset'))
    expect(container.textContent).toContain('statistics blocks')
    await click(button('Reset to defaults'))
    await click(button('Cancel'))
    expect(useSettings.getState().holdTime).toBe(500)
    await click(button('Reset to defaults'))
    await click(button('Timer'))
    await click(button('Reset'))
    expect(container.querySelector('[role="status"]')).toBeNull()
    await click(button('Reset to defaults'))
    await click(button('Confirm reset'))
    expect(useSettings.getState()).toMatchObject({ ...DEFAULT_SETTINGS, currentSessionId: 'practice' })
    expect(container.querySelector('[role="status"]')).toBeNull()
  })

  it('keeps current-session data tools and explains local-only backup scope', async () => {
    await click(button('Data'))
    expect(container.textContent).toContain('Current session: Practice')
    expect(container.textContent).toContain('Make CubeLap work your way')
    expect(container.textContent).toContain('CubeLap backups include all sessions and solves')
    expect(container.textContent).toContain('legacy All in Rubik backups (v1–4), and csTimer files')
    expect(container.textContent).toContain('Even in replace mode, CubeLap ignores Academy data')
    expect(container.textContent).toContain('previously exported All in Rubik v4 backup')
    expect(container.textContent).toContain('not synced between devices')
    expect(button('Export session (CSV)').disabled).toBe(false)
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Import mode"]')?.value).toBe('merge')
    expect(container.textContent).toContain('Import file (CubeLap, legacy All in Rubik, or csTimer)')
    await click(button('Back up CubeLap (JSON)'))
    expect(exportAll).toHaveBeenCalledOnce()
    expect(downloadJson).toHaveBeenCalledWith({ app: 'cubelap', version: 1 }, expect.stringMatching(/^cubelap-backup-\d{4}-\d{2}-\d{2}\.json$/))
    expect(useSettings.getState().currentSessionId).toBe('practice')
    await click(button('Export session to csTimer'))
    expect(exportSessionCsTimer).toHaveBeenCalledWith('practice')
    expect(downloadJson).toHaveBeenCalledWith({ session1: [] }, expect.stringMatching(/^cstimer-Practice-\d{4}-\d{2}-\d{2}\.txt$/))
    await click(button('Export preferences'))
    expect(downloadJson).toHaveBeenCalledWith(expect.objectContaining({ version: 1 }), 'cubelap-preferences.json')
    await click(button('Appearance'))
    expect(control('Accent preset').textContent).toBe('CubeLap green')
    expect(control('Timer font').textContent).toBe('Competition (CubeLap default)')
  })

  it('exports a separate progress file for CubeLore and explains the shared formula records', async () => {
    await click(button('Data'))
    const action = button('Export progress for CubeLore (JSON)')
    const hint = document.getElementById(action.getAttribute('aria-describedby')!)?.textContent
    expect(hint).toContain('original All in Rubik site address in the same browser profile')
    expect(hint).toContain('Trainer and Learn shared the same formula records')
    await click(action)
    expect(exportCubeLoreProgress).toHaveBeenCalledOnce()
    expect(downloadJson).toHaveBeenLastCalledWith({ app: 'cubelore', version: 1, exportedAt: 0, algProgress: [], academyProgress: [], academyAssessments: [] }, 'cubelore-progress-1970-01-01.json')
  })
})
