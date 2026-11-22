import { useEffect, useRef } from 'react'
import type { TwistyPlayer } from 'cubing/twisty'
import { currentPattern, useSmartCube } from './smartCube'

export function SmartCubeVisual() {
  const { version, status } = useSmartCube()
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<TwistyPlayer | null>(null)
  useEffect(() => {
    let cancelled = false
    void import('cubing/twisty').then(({ TwistyPlayer }) => {
      if (cancelled) return
      const view = new TwistyPlayer({ puzzle: '3x3x3', controlPanel: 'none', background: 'none', hintFacelets: 'none' })
      view.experimentalModel.setupTransformation.set(currentPattern()?.experimentalToTransformation() ?? null)
      host.current?.appendChild(view)
      player.current = view
    })
    return () => { cancelled = true; player.current?.remove(); player.current = null }
  }, [])
  useEffect(() => {
    player.current?.experimentalModel.setupTransformation.set(currentPattern()?.experimentalToTransformation() ?? null)
  }, [version])
  return <div className={`smart-cube-visual ${status === 'connected' ? '' : 'is-disconnected'}`} ref={host} role="img" aria-label={status === 'connected' ? 'Live smart cube state' : 'Smart cube disconnected'} />
}
