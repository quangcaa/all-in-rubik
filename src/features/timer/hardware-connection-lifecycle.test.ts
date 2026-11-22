import { afterEach, describe, expect, it, vi } from 'vitest'
import { connectBluetoothTimer, connectStackmat } from './hardware-timer-connection'

afterEach(() => vi.unstubAllGlobals())

function bluetooth() {
  const characteristic = Object.assign(new EventTarget(), {
    startNotifications: vi.fn(async () => characteristic),
    stopNotifications: vi.fn(async () => characteristic),
  })
  const service = { getCharacteristic: vi.fn(async () => characteristic) }
  const server = {
    connected: true, connect: vi.fn(async () => server),
    getPrimaryService: vi.fn(async () => service), disconnect: vi.fn(),
  }
  const device = Object.assign(new EventTarget(), { gatt: server })
  const requestDevice = vi.fn(async () => device)
  vi.stubGlobal('navigator', { bluetooth: { requestDevice } })
  return { characteristic, service, server, device, requestDevice }
}

describe('hardware connection resources', () => {
  it('returns no connection when the Bluetooth chooser is cancelled and allows retrying', async () => {
    const { requestDevice, server } = bluetooth()
    requestDevice.mockRejectedValueOnce(new DOMException('User cancelled the requestDevice() chooser.', 'NotFoundError'))
    await expect(connectBluetoothTimer(() => {})).resolves.toBeNull()
    expect(server.connect).not.toHaveBeenCalled()
    const connection = await connectBluetoothTimer(() => {})
    expect(connection).not.toBeNull()
    await connection?.disconnect()
  })
  it('preserves Bluetooth chooser permission failures', async () => {
    const { requestDevice } = bluetooth()
    const error = new DOMException('Bluetooth permission denied', 'SecurityError')
    requestDevice.mockRejectedValueOnce(error)
    await expect(connectBluetoothTimer(() => {})).rejects.toBe(error)
  })
  it.each(['service', 'characteristic'] as const)('preserves GATT NotFoundError for a missing %s', async (missing) => {
    const { server, service } = bluetooth()
    const error = new DOMException(`Missing ${missing}`, 'NotFoundError')
    if (missing === 'service') server.getPrimaryService.mockRejectedValueOnce(error)
    else service.getCharacteristic.mockRejectedValueOnce(error)
    await expect(connectBluetoothTimer(() => {})).rejects.toBe(error)
    expect(server.disconnect).toHaveBeenCalled()
  })
  it('disconnects GATT after a failed service handshake', async () => {
    const { server } = bluetooth()
    server.getPrimaryService.mockRejectedValueOnce(new Error('Missing service'))
    await expect(connectBluetoothTimer(() => {})).rejects.toThrow('Missing service')
    expect(server.disconnect).toHaveBeenCalled()
  })
  it('awaits notifications and closes only once on explicit disconnect', async () => {
    const { characteristic, server } = bluetooth()
    const connection = await connectBluetoothTimer(() => {})
    expect(connection).not.toBeNull()
    expect(characteristic.startNotifications).toHaveBeenCalledOnce()
    await connection!.disconnect()
    await connection!.disconnect()
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce()
    expect(server.disconnect).toHaveBeenCalledOnce()
  })
  it('cancels a late GATT handshake without leaving a connected device', async () => {
    const { server } = bluetooth()
    let finish!: () => void
    server.connect.mockImplementationOnce(() => new Promise((resolve) => {
      finish = () => { server.connected = true; resolve(server) }
    }))
    const controller = new AbortController()
    const pending = connectBluetoothTimer(() => {}, controller.signal)
    await vi.waitFor(() => expect(server.connect).toHaveBeenCalled())
    controller.abort()
    finish()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(server.disconnect).toHaveBeenCalled()
    expect(server.getPrimaryService).not.toHaveBeenCalled()
  })
  it('turns an unexpected Bluetooth disconnect into a cancellation event', async () => {
    const { device } = bluetooth()
    const emit = vi.fn()
    const connection = await connectBluetoothTimer(emit)
    expect(connection).not.toBeNull()
    device.dispatchEvent(new Event('gattserverdisconnected'))
    expect(emit).toHaveBeenCalledWith({ type: 'disconnect' })
    await connection!.disconnect()
  })
  it('closes audio context after denied microphone permission', async () => {
    const close = vi.fn(async () => {})
    vi.stubGlobal('AudioContext', class {
      state = 'running'
      resume = async () => {}
      close = close
    })
    vi.stubGlobal('window', { AudioContext: globalThis.AudioContext })
    vi.stubGlobal('navigator', { mediaDevices: {
      getUserMedia: vi.fn(async () => { throw new DOMException('Microphone denied', 'NotAllowedError') }),
    } })
    await expect(connectStackmat('', () => {})).rejects.toThrow('Microphone denied')
    expect(close).toHaveBeenCalledOnce()
  })
  it('stops a microphone stream granted after the user leaves the mode', async () => {
    const close = vi.fn(async () => {})
    vi.stubGlobal('AudioContext', class {
      state = 'running'
      resume = async () => {}
      close = close
    })
    vi.stubGlobal('window', { AudioContext: globalThis.AudioContext })
    const stop = vi.fn()
    let grant!: () => void
    vi.stubGlobal('navigator', { mediaDevices: {
      getUserMedia: () => new Promise((resolve) => { grant = () => resolve({ getTracks: () => [{ stop }] }) }),
    } })
    const controller = new AbortController()
    const pending = connectStackmat('', () => {}, controller.signal)
    controller.abort()
    grant()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(close).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledOnce()
  })
})
