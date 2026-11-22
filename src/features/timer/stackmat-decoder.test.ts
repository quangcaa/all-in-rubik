import { describe, expect, it } from 'vitest'
import { parseStackmatPacket, StackmatDecoder, type StackmatPacket } from './stackmat-decoder'

export function encodeStackmat(header: string, digits: string) {
  const checksum = [...digits].reduce((sum, digit) => sum + Number(digit), 64)
  return header + digits + String.fromCharCode(checksum) + '\r\n'
}

function pcm(packet: string, sampleRate: number, inverted: boolean, amplitude: number, offset: number) {
  const bits = new Array<number>(25).fill(1)
  for (const character of packet.repeat(3)) {
    bits.push(0)
    for (let bit = 0; bit < 8; bit++) bits.push(character.charCodeAt(0) >> bit & 1)
    bits.push(1)
  }
  bits.push(...new Array<number>(20).fill(1))
  return Float32Array.from({ length: Math.ceil(bits.length * sampleRate / 1200) }, (_, i) => {
    const value = bits[Math.floor(i * 1200 / sampleRate)] ?? 1
    return offset + (value === (inverted ? 0 : 1) ? amplitude : -amplitude)
  })
}

describe('StackMat audio protocol', () => {
  it('validates both centisecond and millisecond packets', () => {
    expect(parseStackmatPacket(encodeStackmat('S', '11234'))).toEqual({ header: 'S', time: 72340 })
    expect(parseStackmatPacket(encodeStackmat('A', '012345'))).toEqual({ header: 'A', time: 12345 })
    expect(parseStackmatPacket(encodeStackmat(' ', '000001'))?.time).toBe(1)
  })
  it('rejects malformed framing, checksums, seconds and headers', () => {
    expect(parseStackmatPacket('S01234X\r\n')).toBeNull()
    expect(parseStackmatPacket(encodeStackmat('S', '06000'))).toBeNull()
    expect(parseStackmatPacket(encodeStackmat('Z', '01234'))).toBeNull()
    expect(parseStackmatPacket(encodeStackmat('S', '01234').trim())).toBeNull()
  })
  for (const rate of [44100, 48000, 96000]) {
    for (const inverted of [false, true]) {
      it(`decodes ${rate} Hz streaming PCM, inverted=${inverted}`, () => {
        const packets: StackmatPacket[] = []
        const decoder = new StackmatDecoder(rate, (packet) => packets.push(packet))
        const samples = pcm(encodeStackmat('S', '112345'), rate, inverted, 0.02, 0.01)
        for (let i = 0; i < samples.length; i += 128) decoder.push(samples.slice(i, i + 128))
        expect(packets).toContainEqual({ header: 'S', time: 72345 })
      })
    }
  }
  it('does not interpret silence or invalid audio packets as timer input', () => {
    const packets: StackmatPacket[] = []
    const decoder = new StackmatDecoder(48000, (packet) => packets.push(packet))
    decoder.push(new Float32Array(48000))
    decoder.push(pcm('S12345X\r\n', 48000, false, 0.5, 0))
    expect(packets).toEqual([])
  })
})
