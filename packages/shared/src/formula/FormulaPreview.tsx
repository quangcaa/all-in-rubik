import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { TwistyPlayer } from 'cubing/twisty'
import type { PuzzleInfo } from '../data/algs/types'
import { getFormulaPreview, getFormulaPuzzle, hasFormulaState, type FormulaState } from './formulaPattern'

const CAMERA = { latitude: 35, longitude: 30 }

type PreviewProps = FormulaState & { label: string }

export function FormulaPreview({ puzzle = '3x3', ...props }: PreviewProps) {
  const { info } = getFormulaPuzzle(puzzle)
  if (info.no3D || !hasFormulaState(props)) return null
  return <PuzzlePreview key={puzzle} {...props} info={info} />
}

function PuzzlePreview({ info, setup, alg, stickering, played = '', label }: Omit<PreviewProps, 'puzzle'> & { info: PuzzleInfo }) {
  const host = useRef<HTMLDivElement>(null)
  const shown = useRef(played)
  const current = useRef<{ player: TwistyPlayer; dispose: () => void } | null>(null)
  const [player, setPlayer] = useState<TwistyPlayer | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => () => {
    current.current?.dispose()
    current.current = null
  }, [])

  // Reuse one WebGL player and keep the user's camera angle when the formula changes.
  useEffect(() => {
    let active = true
    const fail = () => {
      current.current?.dispose()
      current.current = null
      setPlayer(null)
      setUnavailable(true)
    }
    const update = async () => {
      setUnavailable(false)
      const state = await getFormulaPreview({ puzzle: info.id, setup: setup ?? '', alg, stickering })
      if (!active) return
      let cube = current.current?.player
      if (!cube) {
        const gl = document.createElement('canvas').getContext('webgl2')
        if (!gl) throw new Error('WebGL 2 unavailable')
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        const { TwistyPlayer } = await import('cubing/twisty')
        if (!active) return
        cube = new TwistyPlayer({
          puzzle: info.cubingId, visualization: '3D', background: 'none', controlPanel: 'none',
          hintFacelets: 'none', experimentalInitialHintFaceletsAnimation: 'none',
          experimentalMovePressInput: 'none', viewerLink: 'none', cameraLatitude: CAMERA.latitude, cameraLongitude: CAMERA.longitude,
          tempoScale: 1.6,
        })
        const created = cube
        cube.experimentalSetFlashLevel('none')
        const errors = cube.experimentalModel.userVisibleErrorTracker
        const onError = ({ errors }: { errors: string[] }) => {
          if (errors.length && current.current?.player === created) fail()
        }
        errors.addFreshListener(onError)
        current.current = { player: cube, dispose: () => { errors.removeFreshListener(onError); created.remove() } }
      }
      cube.experimentalSetupAlg = state.setup
      if (info.stickeringMask) cube.experimentalStickeringMaskOrbits = state.mask
      cube.alg = shown.current
      cube.timestamp = 'end'
      if (!cube.isConnected) host.current!.appendChild(cube)
      setPlayer(cube)
    }
    void update().catch(() => { if (active) fail() })
    return () => { active = false }
  }, [info, setup, alg, stickering])

  // A single forward step animates the new turn; any other jump is applied instantly.
  useEffect(() => {
    const previous = shown.current
    shown.current = played
    if (!player || previous === played) return
    const added = previous ? played.startsWith(`${previous} `) && played.slice(previous.length + 1) : played
    if (added && !added.includes(' ') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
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

  return (
    <div
      ref={host}
      hidden={unavailable}
      role={unavailable ? undefined : 'group'}
      aria-label={unavailable ? undefined : label}
      aria-busy={unavailable ? undefined : !player}
      tabIndex={player ? 0 : undefined}
      onKeyDown={turnView}
      className={unavailable ? undefined : 'formula-preview-cube'}
    />
  )
}
