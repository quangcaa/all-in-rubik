import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { TwistyPlayer } from 'cubing/twisty'
import { getFormulaPreview, type FormulaState } from './formulaPattern'

const CAMERA = { latitude: 35, longitude: 30 }

export function FormulaPreview({ id, setup, alg, stickering, label }: FormulaState & { id: string; label: string }) {
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<TwistyPlayer | null>(null)
  const hint = useId()
  const [phase, setPhase] = useState<'loading' | 'available' | 'unavailable'>('loading')

  useEffect(() => {
    const element = host.current!
    let active = true
    let detachErrorListener: (() => void) | undefined
    const unavailable = () => {
      if (!active) return
      player.current?.remove()
      player.current = null
      setPhase('unavailable')
    }
    const show = async () => {
      const gl = document.createElement('canvas').getContext('webgl2')
      if (!gl) throw new Error('WebGL 2 unavailable')
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      const [{ TwistyPlayer }, state] = await Promise.all([import('cubing/twisty'), getFormulaPreview({ setup, alg, stickering })])
      if (!active) return
      const cube = new TwistyPlayer({
        puzzle: '3x3x3', visualization: '3D', experimentalSetupAlg: state.setup,
        experimentalStickeringMaskOrbits: state.mask, background: 'none', controlPanel: 'none',
        hintFacelets: 'none', experimentalInitialHintFaceletsAnimation: 'none',
        experimentalMovePressInput: 'none', viewerLink: 'none', cameraLatitude: CAMERA.latitude, cameraLongitude: CAMERA.longitude,
      })
      cube.timestamp = 'start'
      cube.experimentalSetFlashLevel('none')
      player.current = cube
      const errors = cube.experimentalModel.userVisibleErrorTracker
      const onError = ({ errors }: { errors: string[] }) => { if (errors.length) unavailable() }
      errors.addFreshListener(onError)
      detachErrorListener = () => errors.removeFreshListener(onError)
      element.appendChild(cube)
      setPhase('available')
    }
    void show().catch(unavailable)
    return () => {
      active = false
      detachErrorListener?.()
      player.current?.remove()
      player.current = null
    }
  }, [setup, alg, stickering])

  const turnView = (event: KeyboardEvent<HTMLDivElement>) => {
    const scene = player.current?.experimentalModel.twistySceneModel
    if (!scene || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const vertical = event.key === 'ArrowUp' ? 15 : event.key === 'ArrowDown' ? -15 : 0
    const horizontal = event.key === 'ArrowLeft' ? -15 : event.key === 'ArrowRight' ? 15 : 0
    if (!vertical && !horizontal && event.key !== 'Home') return
    event.preventDefault()
    const current = scene.orbitCoordinates.get()
    scene.orbitCoordinatesRequest.set(event.key === 'Home' ? CAMERA : current.then(({ latitude, longitude }) => ({
      latitude: Math.max(-80, Math.min(80, latitude + vertical)), longitude: longitude + horizontal,
    })))
  }

  return (
    <div id={id} className="formula-preview">
      {phase !== 'unavailable' && <div ref={host} role="group" aria-label={label} aria-describedby={hint} tabIndex={phase === 'available' ? 0 : undefined} onKeyDown={turnView} className="formula-preview-cube" />}
      <p id={hint} className="formula-meta" role="status">
        {phase === 'loading' ? 'Đang tải khối 3D…' : phase === 'unavailable' ? 'Không thể mở 3D trên thiết bị này. Bạn vẫn có thể dùng hình 2D.' : 'Kéo hoặc dùng các phím mũi tên để đổi góc nhìn. Nhấn Home để về góc ban đầu.'}
      </p>
    </div>
  )
}
