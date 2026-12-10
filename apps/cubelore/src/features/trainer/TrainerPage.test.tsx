// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../../App'
import { db } from '../../db/db'

let host: HTMLDivElement
let root: Root
const button = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent === text)!
const click = async (item: HTMLElement) => { await act(async () => item.click()) }
const keyEvent = async (target: EventTarget, type: 'keydown' | 'keyup', key: string, repeat = false) => {
  const event = new KeyboardEvent(type, { key, code: key === ' ' ? 'Space' : key, bubbles: true, cancelable: true, repeat })
  await act(async () => { target.dispatchEvent(event) })
  return event.defaultPrevented
}
const space = (target: EventTarget = window, repeat = false) => keyEvent(target, 'keydown', ' ', repeat)
const mount = async (url: string) => { await act(async () => root.render(<MemoryRouter initialEntries={[url]}><App /></MemoryRouter>)) }
const waitForButton = (text: string) => vi.waitFor(() => expect(button(text)).toBeTruthy())
const select = async (id: string, value: string) => {
  const input = host.querySelector<HTMLSelectElement>(`#${id}`)!
  await act(async () => { input.value = value; input.dispatchEvent(new Event('change', { bubbles: true })) })
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await db.open()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await Promise.all([import('./TrainerPage'), import('./StatsPage')])
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  await db.delete()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('deep links to one case and saves only confirmed positive times, then shares real Best/Avg with stats', async () => {
  await mount('/t?set=pll&case=pll-aa')
  await waitForButton('Bắt đầu')
  expect(host.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe('/t')
  expect(host.querySelector('#practice-round-title')?.textContent).toBe('PLL Aa')
  expect(host.querySelectorAll('input:checked')).toHaveLength(1)
  const clock = vi.spyOn(performance, 'now').mockReturnValue(2000)
  await space(host.querySelector('input:checked')!)
  expect(button('Bắt đầu')).toBeTruthy()
  await space(button('Bắt đầu'))
  await space(window, true)
  expect(button('Dừng')).toBeTruthy()
  expect(button('Ca tiếp →').disabled).toBe(true)
  clock.mockReturnValue(3240)
  await click(button('Dừng'))
  expect(await db.practiceAttempts.count()).toBe(0)
  const confirm = button('Xác nhận đúng và lưu')
  expect(document.activeElement).toBe(confirm)
  await click(confirm)
  expect(await db.practiceAttempts.toArray()).toEqual([expect.objectContaining({ caseId: 'pll-aa', set: 'pll', durationMs: 1240 })])
  await act(async () => { await db.practiceAttempts.put({ id: 'second', caseId: 'pll-aa', set: 'pll', durationMs: 2240, createdAt: Date.now() }) })
  await vi.waitFor(() => expect(host.querySelector('.practice-metrics')?.textContent).toContain('Avg1.740 s'))
  await click(host.querySelector<HTMLAnchorElement>('nav a[href="/stats"]')!)
  await vi.waitFor(() => expect(host.querySelector('tbody')?.textContent).toBe('PLL Aa1.240 s1.740 s2'))
  expect(host.querySelector('tbody a')?.getAttribute('href')).toBe('/t?set=pll&case=pll-aa')
  await select('practice-stats-set', 'oll')
  expect(host.textContent).toContain('Chưa có lượt hợp lệ cho OLL.')
})

it.each(['Enter', ' '])('does not let the held %j stop key activate the newly focused confirmation', async (key) => {
  await mount('/t?set=pll&case=pll-aa')
  await waitForButton('Bắt đầu')
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  await click(button('Bắt đầu'))
  clock.mockReturnValue(2200)
  const stop = button('Dừng')
  stop.focus()
  // Happy DOM does not synthesize native button clicks from dispatched key events.
  if (!await keyEvent(stop, 'keydown', key) && key === 'Enter') await click(stop)
  const confirm = button('Xác nhận đúng và lưu')
  expect(document.activeElement).toBe(confirm)
  expect(await keyEvent(confirm, 'keydown', key, true)).toBe(true)
  expect(await keyEvent(confirm, 'keyup', key)).toBe(true)
  expect(await db.practiceAttempts.count()).toBe(0)
  expect(await keyEvent(confirm, 'keydown', key)).toBe(false)
  if (key === ' ') expect(await keyEvent(confirm, 'keyup', key)).toBe(false)
  await click(confirm)
  expect(await db.practiceAttempts.count()).toBe(1)
})

it('writes only once when confirmation is activated twice before React renders the saving state', async () => {
  await mount('/t?set=pll&case=pll-aa')
  await waitForButton('Bắt đầu')
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  await click(button('Bắt đầu'))
  clock.mockReturnValue(2200)
  await click(button('Dừng'))
  const put = vi.spyOn(db.practiceAttempts, 'put')
  const confirm = button('Xác nhận đúng và lưu')
  await act(async () => { confirm.click(); confirm.click() })
  expect(put).toHaveBeenCalledTimes(1)
  expect(await db.practiceAttempts.count()).toBe(1)
})

it.each([
  ['/t?set=missing-set', 'Bộ công thức trong liên kết không được hỗ trợ.', '/t', 'F2L 1'],
  ['/t?puzzle=2x2&set=pll&case=pll-aa', 'Bộ PLL không thuộc khối 2×2.', '/t?puzzle=2x2', 'Sune'],
  ['/t?set=oll&case=pll-aa', 'Ca trong liên kết không thuộc bộ OLL.', '/t?set=oll', 'OLL 1'],
  ['/t?set=pll&case=pll-missing', 'Không tìm thấy ca trong liên kết.', '/t?set=pll', 'PLL H'],
])('blocks timing an unrelated case for %s until the user resets the link', async (url, message, resetUrl, title) => {
  await mount(url)
  await vi.waitFor(() => expect(host.querySelector('[role="alert"]')?.textContent).toContain(message))
  expect(button('Bắt đầu')).toBeUndefined()
  const reset = host.querySelector<HTMLAnchorElement>(`.practice-panel a[href="${resetUrl}"]`)!
  await click(reset)
  await waitForButton('Bắt đầu')
  expect(host.querySelector('[role="alert"]')).toBeNull()
  expect(host.querySelector('#practice-round-title')?.textContent).toBe(title)
})

it('excludes revealed, skipped and zero-time attempts and cycles only through selected cases', async () => {
  await mount('/t?set=oll&case=oll-27')
  await waitForButton('Bắt đầu')
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  const scramble = () => host.querySelector('.practice-scramble code')?.textContent
  const first = scramble()
  await click(button('Hiện gợi ý'))
  expect(host.querySelector<HTMLElement>('#practice-hint')?.hidden).toBe(false)
  await click(button('Ẩn gợi ý'))
  await click(button('Bắt đầu'))
  clock.mockReturnValue(1800)
  await space(button('Dừng'))
  expect(button('Xác nhận đúng và lưu')).toBeUndefined()
  expect(host.textContent).toContain('lượt này không được lưu')
  await click(button('Ca tiếp →'))
  expect(scramble()).not.toBe(first)
  expect(host.querySelector<HTMLElement>('#practice-hint')?.hidden).toBe(true)
  await click(button('Bắt đầu'))
  await click(button('Dừng'))
  expect(button('Xác nhận đúng và lưu')).toBeUndefined()
  await click(button('Ca tiếp →'))
  await click(button('Bắt đầu'))
  clock.mockReturnValue(2500)
  await click(button('Dừng'))
  await click(button('Bỏ lượt và sang ca tiếp'))
  expect(await db.practiceAttempts.count()).toBe(0)
  expect(host.querySelector('#practice-round-title')?.textContent).toBe('OLL 27')
  await click(button('Bỏ chọn'))
  expect(host.textContent).toContain('Chưa có ca được chọn')
  await click(button('F2L'))
  await waitForButton('Bắt đầu')
  expect(host.querySelector('#practice-round-title')?.textContent).toBe('F2L 1')
})

it('switches puzzles, saves a 2×2 result and reopens it from filtered stats', async () => {
  await mount('/t')
  await waitForButton('Bắt đầu')
  expect(host.querySelector('a[href="/t/pllrecog"]')).not.toBeNull()
  await select('practice-puzzle', '2x2')
  await waitForButton('Bắt đầu')
  expect(host.querySelector('a[href="/t/pllrecog"]')).toBeNull()
  expect(host.querySelector('a[href="/a/2x2/ortegaoll/ortegaoll-sune"]')).not.toBeNull()
  await vi.waitFor(() => expect(host.querySelector('.practice-scramble [role="img"] svg')).not.toBeNull())
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  await click(button('Bắt đầu'))
  expect(host.querySelector('#practice-puzzle')?.closest('fieldset')?.disabled).toBe(true)
  clock.mockReturnValue(2300)
  await click(button('Dừng'))
  await click(button('Xác nhận đúng và lưu'))
  await act(async () => { await db.practiceAttempts.put({ id: 'legacy', caseId: 'pll-aa', set: 'pll', durationMs: 2240, createdAt: Date.now() }) })
  await click(host.querySelector<HTMLAnchorElement>('nav a[href="/stats"]')!)
  await vi.waitFor(() => expect(host.querySelectorAll('tbody tr')).toHaveLength(2))
  await select('practice-stats-set', 'pll')
  await select('practice-stats-puzzle', '2x2')
  expect(host.querySelector('#practice-stats-set option[value="pll"]')).toBeNull()
  expect(host.querySelector('tbody')?.textContent).toBe('Sune1.300 s1.300 s1')
  await select('practice-stats-set', 'ortegapbl')
  expect(host.textContent).toContain('Chưa có lượt hợp lệ cho Ortega PBL.')
  await select('practice-stats-set', 'ortegaoll')
  await click(host.querySelector<HTMLAnchorElement>('tbody a[href="/t?set=ortegaoll&case=ortegaoll-sune"]')!)
  await waitForButton('Bắt đầu')
  expect(host.querySelectorAll('input:checked')).toHaveLength(1)
  expect(host.querySelector('.practice-metrics')?.textContent).toContain('Best1.300 s')
})

it('shows an unsupported state instead of a timer or fake diagram for unverified setups', async () => {
  await mount('/t?case=sq1linparitypll-cb')
  await vi.waitFor(() => expect(host.textContent).toContain('Ca từ liên kết chưa có thiết lập luyện hợp lệ.'))
  expect(button('Bắt đầu')).toBeUndefined()
  expect(host.querySelector('.practice-scramble')).toBeNull()
  expect(host.querySelector('a[href="/a/sq1/sq1linparitypll/sq1linparitypll-cb"]')).not.toBeNull()
})
