import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { TwistyPlayer } from 'cubing/twisty'
import { getFormulaPreview, type FormulaState } from './formulaPattern'

const CAMERA = { latitude: 35, longitude: 30 }

export function FormulaPreview({ setup, alg, stickering, played = '', label }: FormulaState & { label: string }) {
  const host = useRef<HTMLDivElement>(null)
  const shown = useRef(played)
  const [player, setPlayer] = useState<TwistyPlayer | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const element = host.current!
    let active = true
    let cube: TwistyPlayer | undefined
    let detachErrorListener: (() => void) | undefined
    const fail = () => {
      if (!active) return
      cube?.remove()
      setPlayer(null)
      setUnavailable(true)
    }
    const create = async () => {
      const gl = document.createElement('canvas').getContext('webgl2')
      if (!gl) throw new Error('WebGL 2 unavailable')
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      const { TwistyPlayer } = await import('cubing/twisty')
      if (!active) return
      cube = new TwistyPlayer({
        puzzle: '3x3x3', visualization: '3D', background: 'none', controlPanel: 'none',
        hintFacelets: 'none', experimentalInitialHintFaceletsAnimation: 'none',
        experimentalMovePressInput: 'none', viewerLink: 'none', cameraLatitude: CAMERA.latitude, cameraLongitude: CAMERA.longitude,
        tempoScale: 1.6,
      })
      cube.timestamp = 'start'
      cube.experimentalSetFlashLevel('none')
      const errors = cube.experimentalModel.userVisibleErrorTracker
      const onError = ({ errors }: { errors: string[] }) => { if (errors.length) fail() }
      errors.addFreshListener(onError)
      detachErrorListener = () => errors.removeFreshListener(onError)
      element.appendChild(cube)
      setPlayer(cube)
    }
    void create().catch(fail)
    return () => {
      active = false
      detachErrorListener?.()
      cube?.remove()
    }
  }, [])

  // Reuse one WebGL player and keep the user's camera angle when the formula changes.
  useEffect(() => {
    if (!player) return
    let active = true
    void getFormulaPreview({ setup, alg, stickering }).then((state) => {
      if (!active) return
      player.experimentalSetupAlg = state.setup
      player.experimentalStickeringMaskOrbits = state.mask
      player.alg = shown.current
      player.timestamp = 'end'
    }).catch(() => { if (active) setUnavailable(true) })
    return () => { active = false }
  }, [player, setup, alg, stickering])

  // A single forward step animates the new turn; any other jump is applied instantly.
  useEffect(() => {
    if (!player || shown.current === played) return
    const previous = shown.current
    shown.current = played
    const added = previous ? played.startsWith(`${previous} `) && played.slice(previous.length + 1) : played
    if (added && !added.includes(' ') && !matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      player.experimentalAddMove(added)
    } else {
      player.alg = played
      player.timestamp = 'end'
    }
  }, [player, played])

  const turnView = (event: KeyboardEvent<HTMLDivElement>) => {
    const scene = player?.experimentalModel.twistySceneModel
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

  if (unavailable) return null
  return (
    <div
      ref={host}
      role="group"
      aria-label={label}
      aria-busy={!player}
      tabIndex={player ? 0 : undefined}
      onKeyDown={turnView}
      className="formula-preview-cube"
    />
  )
}
