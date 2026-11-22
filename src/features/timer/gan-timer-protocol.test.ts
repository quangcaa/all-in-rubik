import { describe, expect, it } from 'vitest'
import { ganTimerChecksum, parseGanTimerEvent } from './gan-timer-protocol'

function frame(state: number, time = [0, 0, 0]) {
  const bytes = new Uint8Array(state === 4 ? 10 : 6)
  bytes[0] = 0xfe
  bytes[3] = state
  if (state === 4) {
    bytes[4] = time[0]
    bytes[5] = time[1]
    new DataView(bytes.buffer).setUint16(6, time[2], true)
  }
  new DataView(bytes.buffer).setUint16(bytes.length - 2, ganTimerChecksum(bytes.subarray(2, -2)), true)
  return new DataView(bytes.buffer)
}

describe('GAN timer Bluetooth protocol', () => {
  it('matches the CRC reference vector', () => {
    expect(ganTimerChecksum(new TextEncoder().encode('123456789'))).toBe(0x29b1)
  })
  it('maps state notifications and ignores FINISHED', () => {
    expect(parseGanTimerEvent(frame(5))).toEqual({ type: 'reset', inspect: true })
    expect(parseGanTimerEvent(frame(6))).toEqual({ type: 'hands-on' })
    expect(parseGanTimerEvent(frame(1))).toEqual({ type: 'ready' })
    expect(parseGanTimerEvent(frame(2))).toEqual({ type: 'hands-off' })
    expect(parseGanTimerEvent(frame(3))).toEqual({ type: 'running' })
    expect(parseGanTimerEvent(frame(0))).toEqual({ type: 'disconnect' })
    expect(parseGanTimerEvent(frame(7))).toBeNull()
  })
  it('reads hardware milliseconds and supports offset DataViews', () => {
    const data = frame(4, [1, 12, 345])
    const padded = new Uint8Array(20)
    padded.set(new Uint8Array(data.buffer), 5)
    expect(parseGanTimerEvent(new DataView(padded.buffer, 5, 10))).toEqual({ type: 'stopped', time: 72345 })
  })
  it('rejects corruption, short packets and invalid times', () => {
    const data = frame(4, [0, 12, 345])
    data.setUint8(5, 13)
    expect(parseGanTimerEvent(data)).toBeNull()
    expect(parseGanTimerEvent(new DataView(new ArrayBuffer(3)))).toBeNull()
    expect(parseGanTimerEvent(frame(4, [0, 60, 0]))).toBeNull()
    expect(parseGanTimerEvent(frame(4, [0, 0, 1000]))).toBeNull()
  })
})
