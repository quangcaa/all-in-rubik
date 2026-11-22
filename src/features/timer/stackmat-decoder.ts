export interface StackmatPacket {
  header: string
  time: number
}

/** StackMat's UART packet is header, M:SS.hh[h], digit checksum + 64, CR LF. */
export function parseStackmatPacket(packet: string): StackmatPacket | null {
  const match = /^([ SILRCA])(\d{5,6})([\s\S])\r\n$/.exec(packet)
  if (!match) return null
  const [, header, digits, checksum] = match
  if (+digits.slice(1, 3) >= 60) return null
  if ([...digits].reduce((sum, digit) => sum + Number(digit), 64) !== checksum.charCodeAt(0)) return null
  return {
    header,
    time: Number(digits[0]) * 60000 + Number(digits.slice(1, 3)) * 1000
      + Number(digits.slice(3).padEnd(3, '0')),
  }
}

class UartReader {
  private previous = 1
  private clock = -1
  private bit = -1
  private byte = 0
  private buffer = ''
  private samplesPerBit: number
  private onPacket: (packet: StackmatPacket) => void

  constructor(samplesPerBit: number, onPacket: (packet: StackmatPacket) => void) {
    this.samplesPerBit = samplesPerBit
    this.onPacket = onPacket
  }

  sample(level: number) {
    if (this.clock < 0) {
      if (this.previous === 1 && level === 0) {
        this.clock = this.samplesPerBit / 2
        this.bit = -1
        this.byte = 0
      }
    } else if (--this.clock <= 0) {
      if (this.bit === -1 && level !== 0) {
        this.clock = -1
      } else if (this.bit === 8) {
        this.clock = -1
        if (level === 1) this.acceptByte(this.byte)
        else this.buffer = ''
      } else {
        if (this.bit >= 0) this.byte |= level << this.bit
        this.bit++
        this.clock += this.samplesPerBit
      }
    }
    this.previous = level
  }

  private acceptByte(byte: number) {
    this.buffer = (this.buffer + String.fromCharCode(byte)).slice(-10)
    if (byte !== 10) return
    // Both generations are accepted without relying on a particular idle polarity.
    const packet = parseStackmatPacket(this.buffer) ?? parseStackmatPacket(this.buffer.slice(-9))
    if (packet) this.onPacket(packet)
    this.buffer = ''
  }
}

/** Streaming PCM decoder. Independent UART readers handle normal/inverted cables. */
export class StackmatDecoder {
  private dc = 0
  private amplitude = 0.01
  private level = 1
  private readers: UartReader[]

  constructor(sampleRate: number, onPacket: (packet: StackmatPacket) => void) {
    this.readers = [new UartReader(sampleRate / 1200, onPacket), new UartReader(sampleRate / 1200, onPacket)]
  }

  push(samples: Float32Array) {
    for (const sample of samples) {
      this.dc += (sample - this.dc) * 0.0005
      const signal = sample - this.dc
      this.amplitude = Math.max(0.00001, this.amplitude + (Math.abs(signal) - this.amplitude) * 0.001)
      const threshold = Math.max(0.00001, this.amplitude * 0.2)
      if (signal > threshold) this.level = 1
      else if (signal < -threshold) this.level = 0
      this.readers[0].sample(this.level)
      this.readers[1].sample(1 - this.level)
    }
  }
}
