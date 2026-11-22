import type { HardwareTimerEvent } from './hardware-timer-state'

export const GAN_TIMER_SERVICE = '0000fff0-0000-1000-8000-00805f9b34fb'
export const GAN_TIMER_STATE = '0000fff5-0000-1000-8000-00805f9b34fb'

/** GAN Smart Timer uses CRC-16/CCITT-FALSE over bytes 2 through the payload. */
export function ganTimerChecksum(bytes: Uint8Array): number {
  let crc = 0xffff
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? crc << 1 ^ 0x1021 : crc << 1
  }
  return crc & 0xffff
}

export function parseGanTimerEvent(data: DataView): HardwareTimerEvent | null {
  if (data.byteLength < 6 || data.getUint8(0) !== 0xfe) return null
  const payload = new Uint8Array(data.buffer, data.byteOffset + 2, data.byteLength - 4)
  if (ganTimerChecksum(payload) !== data.getUint16(data.byteLength - 2, true)) return null
  switch (data.getUint8(3)) {
    case 0: return { type: 'disconnect' }
    case 1: return { type: 'ready' }
    case 2: return { type: 'hands-off' }
    case 3: return { type: 'running' }
    case 4: {
      if (data.byteLength < 10) return null
      const minutes = data.getUint8(4), seconds = data.getUint8(5), milliseconds = data.getUint16(6, true)
      if (seconds >= 60 || milliseconds >= 1000) return null
      return { type: 'stopped', time: minutes * 60000 + seconds * 1000 + milliseconds }
    }
    case 5: return { type: 'reset', inspect: true }
    case 6: return { type: 'hands-on' }
    // FINISHED follows STOPPED and must not save a second result.
    default: return null
  }
}
