import { memo, useEffect, useRef } from 'react'
import { Alg } from 'cubing/alg'
import { cube3x3x3 } from 'cubing/puzzles'
import type { KPattern } from 'cubing/kpuzzle'
import type { ExperimentalStickering } from 'cubing/twisty'

const STICKER_ID = /^(CORNERS|EDGES|CENTERS)-l(\d+)-o(\d+)$/
const DIMMED: Record<string, string> = {
  white: '#ddd', orange: '#a45300', limegreen: '#008800', red: '#900', '#26f': '#2352a6', yellow: '#d6bd55',
}
type Drawing = { svg: SVGSVGElement; colors: Map<string, string> }
const drawings = new Map<boolean, Promise<Drawing>>()
const masks = new Map<string, ReturnType<typeof cube3x3x3.stickeringMask>>()
const solvedGrips = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((tilt) =>
  ['', 'y', 'y2', "y'"].map((turn) => `${tilt} ${turn}`.trim()),
)
const centerKey = (pattern: KPattern) => pattern.patternData.CENTERS.pieces.join()

function getDrawing(lastLayer: boolean) {
  let drawing = drawings.get(lastLayer)
  if (!drawing) {
    drawing = (lastLayer ? cube3x3x3.llSVG() : cube3x3x3.svg()).then((source) => {
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement as unknown as SVGSVGElement
      const colors = new Map<string, string>()
      for (const element of svg.querySelectorAll<SVGElement>('[id]')) {
        if (STICKER_ID.test(element.id)) colors.set(element.id, element.style.fill)
      }
      svg.querySelector('title')?.remove()
      svg.setAttribute('aria-hidden', 'true')
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      // Inline the simple sticker symbols so thumbnails have no document-wide SVG IDs.
      for (const use of svg.querySelectorAll('use')) {
        if (!lastLayer && use.getAttribute('href') === '#sticker') {
          const rect = svg.querySelector('#sticker rect')!.cloneNode() as SVGRectElement
          rect.id = use.id
          rect.setAttribute('transform', use.getAttribute('transform')!)
          use.replaceWith(rect)
        } else {
          use.remove()
        }
      }
      svg.querySelector('defs')?.remove()
      svg.querySelectorAll('[id]:not([id*="-l"])').forEach((element) => element.removeAttribute('id'))
      return { svg, colors }
    })
    drawings.set(lastLayer, drawing)
  }
  return drawing
}

function getMask(stickering: string) {
  let mask = masks.get(stickering)
  if (!mask) {
    mask = cube3x3x3.stickeringMask(stickering as ExperimentalStickering)
    masks.set(stickering, mask)
  }
  return mask
}

function stickerAt(pattern: KPattern, orbit: string, piece: number, face: number) {
  const { pieces, orientation } = pattern.patternData[orbit]
  const count = orbit === 'CORNERS' ? 3 : orbit === 'EDGES' ? 2 : 4
  return [pieces[piece], (count - orientation[piece] + face) % count] as const
}

export const FormulaDiagram = memo(function FormulaDiagram({ setup, alg, stickering = 'full', lastLayer = false, label }: {
  setup?: string
  alg?: string
  stickering?: string
  lastLayer?: boolean
  label: string
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = host.current
    if (!element) return
    let active = true
    void Promise.all([cube3x3x3.kpuzzle(), getDrawing(lastLayer), getMask(stickering)]).then(([puzzle, drawing, mask]) => {
      if (!active) return
      const solved = puzzle.defaultPattern()
      let pattern = solved.applyAlg(setup ?? '')
      let grip = solved
      if (alg) {
        const moves = new Alg(alg)
        // Start with the same centers even if the formula ends with a rotated grip.
        const endCenters = centerKey(solved.applyAlg(moves))
        const endGrip = solvedGrips.find((rotation) => centerKey(solved.applyAlg(rotation)) === endCenters)
        if (endGrip === undefined) return
        pattern = solved.applyAlg(endGrip).applyAlg(moves.invert())
        grip = solved.applyAlg('x2')
      }
      const svg = document.importNode(drawing.svg, true)
      for (const sticker of svg.querySelectorAll<SVGElement>('[id]')) {
        const match = STICKER_ID.exec(sticker.id)
        if (!match) continue
        const [, orbit, piece, face] = match
        const [from, side] = stickerAt(pattern, orbit, Number(piece), Number(face))
        const treatment = mask.orbits[orbit]?.pieces[from]?.facelets[side]
        const [colorPiece, colorSide] = stickerAt(grip, orbit, from, side)
        const color = drawing.colors.get(`${orbit}-l${colorPiece}-o${colorSide}`) ?? 'white'
        sticker.style.fill = treatment === 'ignored' ? '#5a605c' : treatment === 'dim' ? DIMMED[color] ?? color : color
        sticker.removeAttribute('id')
      }
      element.replaceChildren(svg)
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
  }, [setup, alg, stickering, lastLayer, label])

  return <div ref={host} className="formula-diagram" />
})
