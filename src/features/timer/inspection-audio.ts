import { useSettings } from '../../store/settings'

export function inspectionAlert(second: 8 | 12) {
  const { inspectionAlertMode, audioVolume } = useSettings.getState()
  if (inspectionAlertMode === 'off' || audioVolume === 0) return
  if (inspectionAlertMode === 'voice' && 'speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(second === 8 ? 'Eight seconds' : 'Twelve seconds')
    utterance.lang = 'en-US'
    utterance.rate = 1.3
    utterance.volume = audioVolume / 100
    speechSynthesis.cancel()
    speechSynthesis.speak(utterance)
    return
  }
  try {
    const context = new AudioContext()
    const oscillator = context.createOscillator()
    oscillator.frequency.value = second === 8 ? 660 : 880
    const gain = context.createGain()
    gain.gain.value = audioVolume / 100
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.onended = () => { void context.close() }
    oscillator.start()
    oscillator.stop(context.currentTime + (second === 8 ? 0.15 : 0.35))
  } catch {
    // Trình duyệt có thể chặn âm thanh nếu chưa có tương tác.
  }
}
