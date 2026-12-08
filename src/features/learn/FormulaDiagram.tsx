import { useEffect, useRef } from 'react'
import { cube3x3x3 } from 'cubing/puzzles'
import { ExperimentalSVGAnimator, type ExperimentalStickering } from 'cubing/twisty'

export function FormulaDiagram({ setup, stickering = 'full', lastLayer = false, label }: {
  setup: string
  stickering?: string
  lastLayer?: boolean
  label: string
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = host.current
    if (!element) return
    let active = true
    void Promise.all([
      cube3x3x3.kpuzzle(),
      lastLayer ? cube3x3x3.llSVG() : cube3x3x3.svg(),
      cube3x3x3.stickeringMask(stickering as ExperimentalStickering),
    ]).then(([puzzle, source, mask]) => {
      if (!active) return
      const pattern = puzzle.defaultPattern().applyAlg(setup)
      const diagram = new ExperimentalSVGAnimator(puzzle, source, mask)
      diagram.drawPattern(pattern)
      diagram.svgElement.setAttribute('aria-hidden', 'true')
      element.replaceChildren(diagram.wrapperElement)
      element.setAttribute('role', 'img')
      element.setAttribute('aria-label', label)
    }).catch(() => {
      // The formula remains available if its stored setup cannot be drawn.
    })
    return () => {
      active = false
      element.replaceChildren()
      element.removeAttribute('role')
      element.removeAttribute('aria-label')
    }
  }, [setup, stickering, lastLayer, label])

  return <div ref={host} className="formula-diagram" />
}
