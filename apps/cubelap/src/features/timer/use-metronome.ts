import { useCallback, useEffect, useRef, useState } from 'react'

export const MIN_BPM = 30
export const MAX_BPM = 300
export function validBpm(value: number) {
  return Number.isInteger(value) && value >= MIN_BPM && value <= MAX_BPM
}

type Playback = { context: AudioContext; dispose?: () => void }

export function useMetronome() {
  const [playingBpm, setPlayingBpm] = useState<number | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const current = useRef<Playback | null>(null)
  const dispose = useCallback(() => {
    const playback = current.current
    current.current = null
    if (!playback) return
    playback.dispose?.()
    void playback.context.close().catch(() => {})
  }, [])
  useEffect(() => dispose, [dispose])

  const stop = () => {
    dispose()
    setPlayingBpm(null)
    setStarting(false)
  }

  const start = async (bpm: number) => {
    if (!validBpm(bpm) || current.current) return
    setError('')
    setStarting(true)
    let playback: Playback | undefined
    try {
      const context = new AudioContext()
      playback = { context }
      current.current = playback
      await context.resume()
      if (current.current !== playback) return
      const output = context.createGain()
      output.connect(context.destination)
      const voices = new Set<OscillatorNode>()
      const period = 60 / bpm
      let next = context.currentTime + 0.01
      let interval: number | undefined
      playback.dispose = () => {
        window.clearInterval(interval)
        output.disconnect()
        for (const voice of voices) voice.stop()
        voices.clear()
      }
      const schedule = () => {
        if (current.current !== playback) return
        const now = context.currentTime
        // Skip beats missed while the page was throttled rather than playing them in a burst.
        if (next < now) next += Math.ceil((now - next) / period) * period
        while (next < now + 0.1) {
          const voice = context.createOscillator()
          const envelope = context.createGain()
          voice.frequency.value = 880
          envelope.gain.setValueAtTime(0.12, next)
          envelope.gain.exponentialRampToValueAtTime(0.001, next + 0.04)
          voice.connect(envelope)
          envelope.connect(output)
          voices.add(voice)
          voice.onended = () => {
            voices.delete(voice)
            voice.disconnect()
            envelope.disconnect()
          }
          voice.start(next)
          voice.stop(next + 0.04)
          next += period
        }
      }
      schedule()
      interval = window.setInterval(schedule, 25)
      setStarting(false)
      setPlayingBpm(bpm)
    } catch {
      if (playback && current.current !== playback) return
      stop()
      setError('Metronome audio could not start in this browser.')
    }
  }

  return { playingBpm, starting, error, start, stop }
}
