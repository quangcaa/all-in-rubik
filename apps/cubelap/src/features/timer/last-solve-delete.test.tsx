// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { LastSolveModule } from './TimerModules'
import { useSettings } from '../../store/settings'

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), remove: vi.fn() }))
vi.mock('@rubik/shared/components/dialogs', () => ({ confirmDialog: mocks.confirm }))
vi.mock('../../db/db', () => ({ db: { solves: { delete: mocks.remove } } }))
vi.mock('./ScramblePreview', () => ({ ScramblePreview: () => null }))
vi.mock('./solve-detail-modal', () => ({ SolveDetailModal: () => null }))
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })
it.each([[true, false, 0], [true, true, 1], [false, false, 1]] as const)('confirm=%s answer=%s deletes %i times', async (confirm, answer, deletes) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  useSettings.setState({ confirmBeforeDelete: confirm })
  mocks.confirm.mockResolvedValue(answer)
  mocks.remove.mockResolvedValue(undefined)
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => { root.render(<LastSolveModule solves={[{ id: 'latest', sessionId: 's', time: 1234, penalty: 'none', scramble: '', createdAt: 1 }]} precision={2} event="333" />) })
  await act(async () => { container.querySelector<HTMLButtonElement>('[aria-label="Delete last solve"]')!.click() })
  expect(mocks.confirm).toHaveBeenCalledTimes(confirm ? 1 : 0)
  expect(mocks.remove).toHaveBeenCalledTimes(deletes)
  if (deletes) expect(mocks.remove).toHaveBeenCalledWith('latest')
  await act(async () => { root.unmount() })
  container.remove()
})
