// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import { useSettings } from '../../store/settings'
import { inspectionAlert } from './inspection-audio'

afterEach(() => { vi.unstubAllGlobals() })
it('uses selected voice volume and does not create audio when muted or off', () => {
  const speak = vi.fn()
  const cancel = vi.fn()
  const Audio = vi.fn()
  vi.stubGlobal('speechSynthesis', { speak, cancel })
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('AudioContext', Audio)
  useSettings.setState({ inspectionAlertMode: 'voice', audioVolume: 35 })
  inspectionAlert(8)
  expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'Eight seconds', volume: 0.35, lang: 'en-US' }))
  expect(cancel).toHaveBeenCalledOnce()
  useSettings.setState({ inspectionAlertMode: 'off' })
  inspectionAlert(12)
  useSettings.setState({ inspectionAlertMode: 'beep', audioVolume: 0 })
  inspectionAlert(12)
  expect(speak).toHaveBeenCalledOnce()
  expect(Audio).not.toHaveBeenCalled()
})
it('routes beep volume through gain and closes its audio context', () => {
  const oscillator = { frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null as (() => void) | null }
  const gain = { gain: { value: 0 }, connect: vi.fn() }
  const close = vi.fn()
  vi.stubGlobal('AudioContext', class {
    currentTime = 10
    destination = {}
    createOscillator = () => oscillator
    createGain = () => gain
    close = close
  })
  useSettings.setState({ inspectionAlertMode: 'beep', audioVolume: 60 })
  inspectionAlert(12)
  expect(gain.gain.value).toBe(0.6)
  expect(oscillator.frequency.value).toBe(880)
  expect(oscillator.connect).toHaveBeenCalledWith(gain)
  expect(oscillator.stop).toHaveBeenCalledWith(10.35)
  oscillator.onended?.()
  expect(close).toHaveBeenCalledOnce()
})
