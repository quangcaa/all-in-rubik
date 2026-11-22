import { StackmatDecoder } from './stackmat-decoder'

declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

class StackmatProcessor extends AudioWorkletProcessor {
  private decoders = [
    new StackmatDecoder(sampleRate, (packet) => this.port.postMessage(packet)),
    new StackmatDecoder(sampleRate, (packet) => this.port.postMessage(packet)),
  ]

  process(inputs: Float32Array[][]) {
    // Some USB interfaces put the timer signal only on the right channel.
    inputs[0]?.slice(0, 2).forEach((channel, index) => this.decoders[index].push(channel))
    return true
  }
}

registerProcessor('stackmat-input', StackmatProcessor)
