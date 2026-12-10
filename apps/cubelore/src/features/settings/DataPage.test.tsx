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
const formula = { caseId: 'pll-ja', status: 'learning', chosenAlg: 0 } as const
const draft = { lessonId: 'draft-lesson', status: 'learning', contentVersion: 1, answers: {}, updatedAt: 10 } as const
const passed = { ...draft, lessonId: 'passed-lesson', status: 'passed' } as const
const attempt = { id: 'attempt-1', caseId: 'pll-ja', set: 'pll', durationMs: 1300, createdAt: 10 } as const
const backup = { app: 'cubelore', version: 1, exportedAt: 10, algProgress: [{ ...formula, status: 'learned' }], academyProgress: [passed], academyAssessments: [], practiceAttempts: [attempt] }
const mount = (path: string) => act(async () => root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>))
const counts = () => [...host.querySelectorAll('.lore-data-metrics dd')].map((item) => item.textContent)
async function waitFor(check: () => void) {
  const deadline = Date.now() + 1500
  for (;;) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })
    try {
      check()
      return
    } catch (error) {
      if (Date.now() >= deadline) throw error
    }
  }
}
const waitForCounts = (expected: string[]) => waitFor(() => expect(counts()).toEqual(expected))
const backupFeedback = (role: 'alert' | 'status') => host.querySelector(`[aria-labelledby="backup-heading"] [role="${role}"]`)?.textContent
const button = (text: string) => [...host.querySelectorAll('button')].find((item) => item.textContent === text)!

async function upload(contents: string) {
  const input = host.querySelector<HTMLInputElement>('#progress-file')!
  Object.defineProperty(input, 'files', { configurable: true, value: [new File([contents], 'backup.json', { type: 'application/json' })] })
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })))
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await db.open()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await Promise.all([import('./DataPage'), import('./SettingsPage')])
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await db.delete()
})

it('retains the backup entry in Settings and links to the dedicated Data page', async () => {
  await mount('/settings')
  const link = await vi.waitFor(() => {
    const element = host.querySelector<HTMLAnchorElement>('main a[href="/data"]')
    expect(element).not.toBeNull()
    return element!
  })
  expect(host.querySelector('input[type="file"]')).toBeNull()
  await act(async () => link.click())
  await waitForCounts(['0', '0', '0'])
  expect(host.querySelector('h1')?.textContent).toBe('Dữ liệu')
  expect(host.querySelector('nav a[aria-current="page"]')?.getAttribute('href')).toBe('/data')
  expect(host.textContent).toContain('SQLite')
})

it('shows actual counts, rejects invalid JSON without writes and refreshes when a valid import merges', async () => {
  await db.algProgress.put(formula)
  await db.academyProgress.put(draft)
  await db.practiceAttempts.put({ ...attempt, id: 'existing-attempt' })
  await mount('/data')
  await waitForCounts(['1', '0', '1'])
  const input = host.querySelector<HTMLInputElement>('#progress-file')!
  const openPicker = vi.spyOn(input, 'click').mockImplementation(() => {})
  await act(async () => button('Nhập tiến độ').click())
  expect(openPicker).toHaveBeenCalledOnce()

  await upload('{')
  await waitFor(() => expect(backupFeedback('alert')).toBe('Tệp không phải JSON hợp lệ.'))
  expect(counts()).toEqual(['1', '0', '1'])
  expect(await db.algProgress.get(formula.caseId)).toEqual(formula)
  expect(backupFeedback('status')).toBe('')

  await upload(JSON.stringify(backup))
  await waitForCounts(['1', '1', '2'])
  expect(backupFeedback('status')).toContain('Đã nhập 1 bản ghi tiến độ công thức')
  expect(backupFeedback('alert')).toBe('')
  expect(await db.algProgress.get(formula.caseId)).toEqual(backup.algProgress[0])
  expect(await db.academyProgress.get(draft.lessonId)).toEqual(draft)
})

it('downloads a CubeLore JSON backup containing the locally stored progress', async () => {
  await db.algProgress.put(formula)
  const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.download).toMatch(/^cubelore-\d{4}-\d{2}-\d{2}\.json$/)
  })
  await mount('/data')
  await waitForCounts(['1', '0', '0'])
  await act(async () => button('Xuất tiến độ').click())
  await waitFor(() => expect(backupFeedback('status')).toBe('Đã chuẩn bị tệp sao lưu.'))
  expect(click).toHaveBeenCalledOnce()
  const [file] = url.mock.calls[0] as [Blob]
  expect(file.type).toBe('application/json')
  expect(JSON.parse(await file.text())).toMatchObject({ app: 'cubelore', version: 1, algProgress: [formula] })
  await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:backup'))
})

it('announces an IndexedDB read failure instead of showing misleading zero counts', async () => {
  vi.spyOn(db.algProgress, 'count').mockRejectedValueOnce(new Error('read failed'))
  await mount('/data')
  await waitFor(() => expect(host.querySelector('[aria-labelledby="local-heading"] [role="alert"]')?.textContent).toContain('Không đọc được dữ liệu'))
  expect(counts()).toEqual([])
})
