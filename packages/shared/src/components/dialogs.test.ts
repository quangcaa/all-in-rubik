import { afterEach, describe, expect, it } from 'vitest'
import { confirmDialog, promptDialog, useDialogs } from './dialogs'

afterEach(() => useDialogs.setState({ requests: [] }))

describe('shared dialog requests', () => {
  it('queues concurrent requests with distinct identities and independent results', async () => {
    const first = confirmDialog('Delete solve?')
    const second = confirmDialog('Delete solve?')
    const requests = useDialogs.getState().requests
    expect(requests).toHaveLength(2)
    expect(requests[0].id).not.toBe(requests[1].id)
    requests[0].resolve(null)
    requests[1].resolve('confirmed')
    await expect(first).resolves.toBe(false)
    await expect(second).resolves.toBe(true)
  })

  it('keeps cancellation final and settles the next queued request independently', async () => {
    const cancelled = confirmDialog('Delete solve?')
    const confirmed = confirmDialog('Delete session?')
    const [first, second] = useDialogs.getState().requests

    first.resolve(null)
    first.resolve('confirmed')
    useDialogs.setState((s) => ({ requests: s.requests.slice(1) }))
    expect(useDialogs.getState().requests[0]).toBe(second)
    second.resolve('confirmed')
    second.resolve(null)

    await expect(cancelled).resolves.toBe(false)
    await expect(confirmed).resolves.toBe(true)
  })

  it('preserves prompt initial values and returns submitted text', async () => {
    const result = promptDialog('MAC address', 'AA:BB:CC:DD:EE:FF')
    const request = useDialogs.getState().requests[0]
    expect(request.initialValue).toBe('AA:BB:CC:DD:EE:FF')
    request.resolve('11:22:33:44:55:66')
    await expect(result).resolves.toBe('11:22:33:44:55:66')
  })

  it('returns null when a prompt is cancelled', async () => {
    const result = promptDialog('MAC address')
    useDialogs.getState().requests[0].resolve(null)
    await expect(result).resolves.toBeNull()
  })
})
