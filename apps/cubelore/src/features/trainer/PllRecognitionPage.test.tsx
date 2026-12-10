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
const button = (text: string) => [...host.querySelectorAll('button')].find((item) => item.textContent === text)!
const click = (item: HTMLElement) => act(async () => item.click())
const mount = (url: string) => act(async () => root.render(<MemoryRouter initialEntries={[url]}><App /></MemoryRouter>))
const image = () => host.querySelector('svg[role="img"]')
const status = () => host.querySelector('.practice-round [role="status"]')?.textContent
const counts = () => [...host.querySelectorAll('.practice-metrics dd')].map((item) => item.textContent)

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await Promise.all([import('./PllRecognitionPage'), import('./TrainerPage'), import('../learn/cfop/CatalogPage')])
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  await db.delete()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('shows only the two sticker rows and scores wrong, correct, and revealed rounds once without practice attempts', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  await mount('/t/pllrecog')
  await vi.waitFor(() => expect(image()).toBeTruthy())
  expect(image()?.querySelectorAll('g')).toHaveLength(2)
  expect([...image()!.querySelectorAll('g')].map((row) => row.children.length)).toEqual([3, 3])
  expect(image()?.getAttribute('aria-label')).not.toMatch(/PLL H|PLL Z/)
  expect(host.querySelector('.practice-round a, .formula-sequence, .practice-moves, [data-current=true]')).toBeNull()
  expect(status()).toBe('')
  expect(button('Ca tiếp theo →').disabled).toBe(true)
  await act(async () => { button('PLL Z').click(); button('Mở đáp án').click() })
  expect(status()).toBe('Chưa đúng. Đáp án: PLL H.')
  expect(counts()).toEqual(['0', '1', '0'])
  expect(document.activeElement).toBe(button('Ca tiếp theo →'))
  await click(button('Ca tiếp theo →'))
  expect(document.activeElement?.id).toBe('pll-question')
  expect(status()).toBe('')
  await click(button('PLL Z'))
  expect(status()).toBe('Đúng! Đáp án: PLL Z.')
  await click(button('Ca tiếp theo →'))
  await click(button('Mở đáp án'))
  expect(status()).toBe('Đã mở đáp án. Đáp án: PLL H.')
  expect(counts()).toEqual(['1', '1', '1'])
  expect(await db.practiceAttempts.count()).toBe(0)
  await click(host.querySelector<HTMLAnchorElement>('main a[href="/t"]')!)
  await vi.waitFor(() => expect(host.querySelector('h1')?.textContent).toBe('Luyện công thức'))
  await click(host.querySelector<HTMLAnchorElement>('a[href="/t/pllrecog"]')!)
  await vi.waitFor(() => expect(counts()).toEqual(['0', '0', '0']))
})

it('supports none, individual and all cases, and changes the visible view even with one selected case', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  await mount('/t/pllrecog')
  await vi.waitFor(() => expect(host.querySelectorAll('input:checked')).toHaveLength(21))
  await click(button('Bỏ chọn tất cả'))
  expect(image()).toBeNull()
  expect(host.querySelector('#pll-question')?.textContent).toBe('Chưa có ca được chọn')
  expect(host.querySelectorAll('input:checked')).toHaveLength(0)
  await click(host.querySelector<HTMLInputElement>('input')!)
  expect(host.querySelectorAll('.pll-recognition-answers button')).toHaveLength(1)
  const first = image()?.getAttribute('aria-label')
  await click(button('Mở đáp án'))
  await click(button('Ca tiếp theo →'))
  expect(image()?.getAttribute('aria-label')).not.toBe(first)
  expect(status()).toBe('')
  await click(button('Chọn tất cả'))
  expect(host.querySelectorAll('input:checked')).toHaveLength(21)
})

it('toggles hints and a recognition timer that stops on answer', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  await mount('/t/pllrecog')
  await vi.waitFor(() => expect(image()).toBeTruthy())
  expect(host.querySelector('.sc-breadcrumb [aria-current="page"]')?.textContent).toBe('Nhận diện PLL')
  expect(host.querySelector('.lore-kicker')).toBeNull()
  const toggle = (name: string) => [...host.querySelectorAll<HTMLInputElement>('input[role="switch"]')].find((item) => item.parentElement?.textContent === name)!
  expect(host.querySelector('.pll-recognition-hint, .pll-recognition-timer')).toBeNull()
  await click(toggle('Hiện gợi ý'))
  expect(host.querySelector('.pll-recognition-hint')?.textContent).toMatch(/^Gợi ý: mặt trái .+, mặt phải .+\.$/)
  await click(toggle('Hiện thời gian'))
  expect(host.querySelector('.pll-recognition-timer')?.textContent).toMatch(/^\d+\.\d{2} s$/)
  await click(button('PLL H'))
  const stopped = host.querySelector('.pll-recognition-timer')?.textContent
  await act(async () => new Promise((resolve) => setTimeout(resolve, 150)))
  expect(host.querySelector('.pll-recognition-timer')?.textContent).toBe(stopped)
  expect(host.querySelector('.pll-recognition-average')?.textContent).toMatch(/^Trung bình khi đúng: \d+\.\d{2} s$/)
})

it('links from the PLL catalog while keeping its algorithm practice link', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
  await mount('/a/3x3/pll')
  const recognition = () => host.querySelector<HTMLAnchorElement>('a[href="/t/pllrecog"]')
  await vi.waitFor(() => expect(recognition()).toBeTruthy())
  expect(host.querySelector('a[href="/t?set=pll"]')).not.toBeNull()
  await click(recognition()!)
  await vi.waitFor(() => expect(image()).toBeTruthy())
})
