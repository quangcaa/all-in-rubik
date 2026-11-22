import type { HardwareTimerEvent } from './hardware-timer-state'
import type { StackmatPacket } from './stackmat-decoder'
import workletUrl from './stackmat-worklet.ts?worker&url'
import { GAN_TIMER_SERVICE, GAN_TIMER_STATE, parseGanTimerEvent } from './gan-timer-protocol'

export interface HardwareConnection {
  disconnect: () => Promise<void>
}

/** Packet-to-event edge detection also rejects a stale nonzero time at connection. */
export function stackmatEvents(emit: (event: HardwareTimerEvent) => void) {
  let previous: StackmatPacket | null = null
  let running = false
  let live = false
  const accept = (packet: StackmatPacket) => {
    if (!live) {
      previous = null
      running = false
      live = true
    }
    if (packet.time === 0) {
      emit({ type: 'reset', inspect: previous != null && previous.time !== 0 })
      running = false
    }
    const advancing = previous != null && packet.time > previous.time
    if (packet.time > 0 && (packet.header === ' ' || packet.header !== 'S' && advancing)) {
      running = true
      emit({ type: 'running', time: packet.time })
    } else if (running && packet.time > 0 && (packet.header === 'S' || !advancing)) {
      running = false
      emit({ type: 'stopped', time: packet.time })
    } else if (packet.time === 0 && packet.header !== previous?.header) {
      if (packet.header === 'A') emit({ type: 'ready' })
      else if (packet.header === 'C' || packet.header === 'L' || packet.header === 'R') emit({ type: 'hands-on' })
      else emit({ type: 'hands-off' })
    }
    previous = packet
  }
  return {
    accept,
    lost: () => { live = false; previous = null; running = false; emit({ type: 'signal-lost' }) },
  }
}

export async function connectStackmat(
  deviceId: string, emit: (event: HardwareTimerEvent) => void, signal?: AbortSignal,
): Promise<HardwareConnection> {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    throw new Error('Audio input requires HTTPS or localhost and a supported browser.')
  }
  const context = new AudioContext()
  let stream: MediaStream | undefined
  let source: MediaStreamAudioSourceNode | undefined
  let node: AudioWorkletNode | undefined
  let gain: GainNode | undefined
  let watchdog: ReturnType<typeof setInterval> | undefined
  let closed = false
  let lastPacket = performance.now()
  let hasSignal = false
  const events = stackmatEvents(emit)
  const disconnect = async () => {
    if (closed) return
    closed = true
    signal?.removeEventListener('abort', aborted)
    clearInterval(watchdog)
    if (node) { node.port.onmessage = null; node.disconnect(); node.port.close() }
    source?.disconnect()
    gain?.disconnect()
    stream?.getTracks().forEach((track) => { track.onended = null; track.stop() })
    if (context.state !== 'closed') await context.close()
  }
  const aborted = () => { void disconnect() }
  signal?.addEventListener('abort', aborted, { once: true })
  try {
    signal?.throwIfAborted()
    // Resume while still in the user's click gesture, before awaiting permission.
    const resume = context.resume().then(() => null, (error: unknown) => error)
    stream = await navigator.mediaDevices.getUserMedia({ audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: false, noiseSuppression: false, autoGainControl: false,
    } })
    if (closed || signal?.aborted) {
      stream.getTracks().forEach((track) => track.stop())
      throw new DOMException('Connection cancelled.', 'AbortError')
    }
    const resumeError = await resume
    if (resumeError) throw resumeError
    await context.audioWorklet.addModule(workletUrl)
    signal?.throwIfAborted()
    source = context.createMediaStreamSource(stream)
    node = new AudioWorkletNode(context, 'stackmat-input', { channelCount: 2, channelCountMode: 'max' })
    gain = context.createGain()
    gain.gain.value = 0
    source.connect(node)
    node.connect(gain).connect(context.destination)
    node.port.onmessage = (message: MessageEvent<StackmatPacket>) => {
      if (closed) return
      const packet = message.data
      if (!packet || !Number.isFinite(packet.time) || packet.time < 0 || !/^[ SILRCA]$/.test(packet.header)) return
      // Stereo interfaces can send the same frame on both channels.
      if (performance.now() - lastPacket < 8 && hasSignal) return
      hasSignal = true
      lastPacket = performance.now()
      events.accept(packet)
    }
    stream.getTracks().forEach((track) => { track.onended = () => {
      if (closed) return
      emit({ type: 'disconnect' })
      void disconnect()
    } })
    watchdog = setInterval(() => {
      if (hasSignal && performance.now() - lastPacket > 1000) {
        hasSignal = false
        events.lost()
      }
    }, 250)
    return { disconnect }
  } catch (error) {
    await disconnect()
    throw error
  }
}

export async function connectBluetoothTimer(emit: (event: HardwareTimerEvent) => void, signal?: AbortSignal): Promise<HardwareConnection | null> {
  if (!('bluetooth' in navigator)) throw new Error('Bluetooth requires Chrome or Edge with Web Bluetooth support.')
  signal?.throwIfAborted()
  let device: BluetoothDevice
  try {
    device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: 'GAN' }, { namePrefix: 'Gan' }, { namePrefix: 'gan' }],
      optionalServices: [GAN_TIMER_SERVICE],
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null
    throw error
  }
  signal?.throwIfAborted()
  let closed = false
  let characteristic: BluetoothRemoteGATTCharacteristic | undefined
  const changed = (event: Event) => {
    if (closed) return
    const data = (event.target as BluetoothRemoteGATTCharacteristic).value
    const parsed = data && parseGanTimerEvent(data)
    if (parsed) emit(parsed)
  }
  const dropped = () => {
    if (closed) return
    emit({ type: 'disconnect' })
    void disconnect()
  }
  const disconnect = async () => {
    if (closed) return
    closed = true
    signal?.removeEventListener('abort', aborted)
    device.removeEventListener('gattserverdisconnected', dropped)
    characteristic?.removeEventListener('characteristicvaluechanged', changed)
    try { await characteristic?.stopNotifications() } catch { /* Already disconnected. */ }
    device.gatt?.disconnect()
  }
  const aborted = () => { void disconnect() }
  signal?.addEventListener('abort', aborted, { once: true })
  device.addEventListener('gattserverdisconnected', dropped)
  try {
    if (!device.gatt) throw new Error('This device does not expose a Bluetooth timer service.')
    const server = await device.gatt.connect()
    signal?.throwIfAborted()
    const service = await server.getPrimaryService(GAN_TIMER_SERVICE)
    signal?.throwIfAborted()
    characteristic = await service.getCharacteristic(GAN_TIMER_STATE)
    signal?.throwIfAborted()
    characteristic.addEventListener('characteristicvaluechanged', changed)
    await characteristic.startNotifications()
    if (closed || !server.connected) throw new Error('The timer disconnected while connecting.')
    return { disconnect }
  } catch (error) {
    await disconnect()
    // A pending GATT connect may finish after cancellation already ran cleanup.
    device.gatt?.disconnect()
    throw error
  }
}
