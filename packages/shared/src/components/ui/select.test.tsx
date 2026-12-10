// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NavbarDropdown } from '../NavbarDropdown'
import { buttonVariants } from './button'

const styles = readFileSync(resolve(import.meta.dirname, '../../index.css'), 'utf8')

let root: Root
let host: HTMLDivElement
let frames: Map<number, FrameRequestCallback>
let nextFrame: number
let now: number
let resizeCallbacks: Set<ResizeObserverCallback>
let scrollHeight: number
let clientHeight: number
const scrollIntoView = vi.fn()

async function flush() {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)) })
}
async function pointer(node: Element, type: string, pointerType = 'mouse') {
  await act(async () => { node.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType, cancelable: true })) })
}
async function frame(elapsed = 20) {
  now += elapsed
  await act(async () => {
    const pending = [...frames.values()]
    frames.clear()
    pending.forEach((callback) => callback(now))
  })
  const viewport = document.querySelector('[data-radix-select-viewport]')
  if (viewport) await act(async () => { viewport.dispatchEvent(new Event('scroll')) })
}
function arrow(direction: 'up' | 'down') {
  return document.querySelector(`[data-slot="select-scroll-${direction}-button"]`)
}
async function open(count = 30, strict = false, pointerOpen = false) {
  const onChange = vi.fn()
  await act(async () => {
    const dropdown = <NavbarDropdown label="Variant" value="0" onChange={onChange}
      options={Array.from({ length: count }, (_, i) => ({ value: String(i), label: `Variant ${i}`, disabled: i === 1 }))} />
    root.render(strict ? <StrictMode>{dropdown}</StrictMode> : dropdown)
  })
  const trigger = host.querySelector('button')!
  if (pointerOpen) await pointer(trigger, 'pointerdown')
  else await act(async () => { trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
  await flush()
  return { viewport: document.querySelector<HTMLElement>('[data-radix-select-viewport]')!, trigger, onChange }
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  frames = new Map()
  nextFrame = 0
  now = 0
  scrollHeight = 900
  clientHeight = 180
  resizeCallbacks = new Set()
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++nextFrame, callback); return nextFrame })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal('ResizeObserver', class {
    callback: ResizeObserverCallback
    constructor(callback: ResizeObserverCallback) { this.callback = callback }
    observe() { resizeCallbacks.add(this.callback) }
    unobserve() {}
    disconnect() { resizeCallbacks.delete(this.callback) }
  })
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute('data-radix-select-viewport') ? scrollHeight : 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute('data-radix-select-viewport') ? clientHeight : 0
  })
  vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(scrollIntoView)
  scrollIntoView.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('NavbarDropdown with real Radix Select', () => {
  it('shares Appearance tokens while keeping icon hover color-only and focus neutral', () => {
    const classes = buttonVariants({ variant: 'icon-action', size: 'icon-sm' })
    expect(classes).toContain('icon-action')
    expect(classes).toContain('size-7')
    expect(classes).not.toMatch(/hover:(?:bg|border|ring)|translate-y|focus-visible:ring/)
    const hover = styles.match(/\.icon-action:hover:not\(:disabled\) \{([^}]+)\}/)?.[1]
    expect(hover?.trim()).toBe('color: var(--action-hover-fg);')
    expect(styles).toContain('--action-hover-fg: var(--app-accent)')
    expect(styles).toContain('--field-border: var(--app-border)')
    expect(styles).toContain('--field-bg: var(--app-bg)')
    expect(styles).toContain('--focus-neutral: var(--app-muted)')
    expect(styles).toContain('.icon-action-danger { --action-hover-fg: #ef4444; }')
    expect(styles).toContain('.icon-action:is([aria-current=page], [aria-pressed=true], [aria-expanded=true])')
    expect(styles).toContain('background: var(--item-hover-bg)')
  })
  it('keeps keyboard focus without an outline, accent border or selection ring', async () => {
    const { trigger } = await open()
    expect(trigger.className).toContain('border-input')
    expect(trigger.className).not.toMatch(/focus-visible:(?:border|ring)/)
    const focusRule = styles.match(/:is\(select\.input, \.select, \.session-select, \[data-slot='select-trigger'\]\):is\(:focus, :focus-visible\) \{([^}]+)\}/)?.[1]
    expect(focusRule).toContain('outline: none')
    expect(focusRule).toContain('box-shadow: none')
    expect(focusRule).not.toMatch(/border-color|outline-offset|accent/)
    expect(styles).not.toContain('.navbar-dropdown-trigger[aria-expanded=true]')
    expect(styles).toContain('.navbar-dropdown-option.is-active { background: var(--app-surface-raised); }')
    expect(styles).toContain('.navbar-dropdown-check { display: inline-flex; flex: 0 0 12px; color: var(--app-accent); }')
  })
  it('restores trigger focus after pointer selection without focus ring classes', async () => {
    const { viewport, onChange, trigger } = await open(30, false, true)
    const option = viewport.querySelectorAll<HTMLElement>('[role="option"]')[2]
    await pointer(trigger, 'pointerup')
    await pointer(option, 'pointermove')
    await pointer(option, 'pointerup')
    await flush()
    expect(onChange).toHaveBeenCalledWith('2')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(trigger.className).not.toMatch(/focus-visible:(?:border|ring)/)
  })
  it('scrolls after pointer opening in StrictMode', async () => {
    const { viewport } = await open(30, true, true)
    expect(viewport).not.toBeNull()
    expect(arrow('down')).not.toBeNull()
    await pointer(arrow('down')!, 'pointerover')
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(4.8)
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(9.6)
  })
  it('keeps scrolling when the first RAF timestamp precedes pointer input in StrictMode', async () => {
    const { viewport } = await open(30, true, true)
    now = 100
    await pointer(arrow('down')!, 'pointerover')
    await frame(-5)
    expect(viewport.scrollTop).toBe(0)
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(4.8)
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(9.6)
  })
  it('keeps hovering at 240px/s when the opposite arrow first appears, without refocusing', async () => {
    const { viewport } = await open()
    expect(viewport).not.toBeNull()
    expect(arrow('up')).toBeNull()
    const down = arrow('down')!
    expect(down).not.toBeNull()
    const focused = document.activeElement
    scrollIntoView.mockClear()
    await pointer(down, 'pointerover')
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(4.8)
    expect(arrow('up')).not.toBeNull()
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(9.6)
    expect(document.activeElement).toBe(focused)
    expect(scrollIntoView).not.toHaveBeenCalled()
    expect(document.querySelector<HTMLElement>('[data-slot="select-content"]')!.scrollTop).toBe(0)
    await pointer(down, 'pointerout')
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(9.6)
  })
  it.each(['pointerup', 'pointercancel'])('stops touch scrolling on %s, including outside the arrow', async (type) => {
    const { viewport } = await open()
    await pointer(arrow('down')!, 'pointerover', 'touch')
    await frame()
    expect(viewport.scrollTop).toBe(0)
    await pointer(arrow('down')!, 'pointerdown', 'touch')
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(4.8)
    await pointer(document.body, type, 'touch')
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(4.8)
  })
  it('clamps both boundaries and hides arrows for nonoverflow and empty content', async () => {
    const { viewport } = await open()
    viewport.scrollTop = 718
    await act(async () => { viewport.dispatchEvent(new Event('scroll')) })
    await pointer(arrow('down')!, 'pointerover')
    await frame()
    expect(viewport.scrollTop).toBe(720)
    expect(arrow('down')).toBeNull()
    await pointer(arrow('up')!, 'pointerover')
    await frame()
    expect(viewport.scrollTop).toBeCloseTo(715.2)
    await pointer(arrow('up')!, 'pointerout')
    viewport.scrollTop = 2
    await pointer(arrow('up')!, 'pointerover')
    await frame()
    expect(viewport.scrollTop).toBe(0)
    expect(arrow('up')).toBeNull()
    scrollHeight = clientHeight
    await act(async () => { [...resizeCallbacks].forEach((callback) => callback([], {} as ResizeObserver)) })
    expect(arrow('down')).toBeNull()
    scrollHeight = 0
    await act(async () => { [...resizeCallbacks].forEach((callback) => callback([], {} as ResizeObserver)) })
    expect(arrow('up')).toBeNull()
    expect(arrow('down')).toBeNull()
  })
  it('retains keyboard navigation, disabled items, selection and trigger focus', async () => {
    const { viewport, onChange, trigger } = await open()
    const options = viewport.querySelectorAll<HTMLElement>('[role="option"]')
    expect(document.activeElement).toBe(options[0])
    await act(async () => { options[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
    await flush()
    expect(document.activeElement).toBe(options[2])
    await act(async () => { options[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    await flush()
    expect(onChange).toHaveBeenCalledWith('2')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
  it('preserves Radix typeahead and Escape dismissal', async () => {
    const { viewport, trigger } = await open()
    const options = viewport.querySelectorAll<HTMLElement>('[role="option"]')
    await act(async () => { options[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true })) })
    await flush()
    expect(document.activeElement).toBe(options[2])
    await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    await flush()
    expect(document.querySelector('[role="listbox"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
  it('cancels the active frame on unmount', async () => {
    await open()
    await pointer(arrow('down')!, 'pointerover')
    expect(frames.size).toBeGreaterThan(0)
    await act(async () => root.render(null))
    expect(frames.size).toBe(0)
  })
})
