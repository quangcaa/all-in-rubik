import { useState, type ComponentProps } from 'react'
import { ImageOff } from 'lucide-react'
import { stickeringOfSet, type AlgCase } from '@rubik/shared/data/algs'
import { FormulaDiagram, type FormulaColorMap } from '@rubik/shared/formula/FormulaDiagram'
import { isLegacySet } from '../learnNavigation'
import './catalog.css'

export function catalogVisual(entry: AlgCase, alg: string | undefined) {
  const { puzzle, set, setup } = entry
  if (!alg?.trim()) return undefined
  const legacy = isLegacySet(puzzle, set)
  const stickering = entry.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
  if (legacy) return { puzzle, alg, stickering, lastLayer: set !== 'f2l' }
  // The generated catalog includes a setup only when the listed algorithms solve it.
  if (setup !== undefined) return { puzzle, setup, stickering, run: alg }
  return undefined
}

function MissingThumbnail({ label }: { label: string }) {
  return <span className="catalog-no-thumbnail" role="img" aria-label={`${label}: Chưa có hình xác minh`}>
    <ImageOff aria-hidden="true" /><span aria-hidden="true">Chưa có hình</span>
  </span>
}

function ThumbnailDiagram(props: ComponentProps<typeof FormulaDiagram>) {
  const [failed, setFailed] = useState(false)
  return failed ? <MissingThumbnail label={props.label} /> : <FormulaDiagram {...props} onError={() => setFailed(true)} />
}

export function CatalogThumbnail({ entry, label, colorMap }: { entry: AlgCase; label: string; colorMap?: FormulaColorMap }) {
  const visual = catalogVisual(entry, entry.algs[0])
  const key = JSON.stringify(visual)
  return <span className="catalog-thumbnail">
    {visual ? <ThumbnailDiagram key={key} {...visual} colorMap={colorMap} label={label} /> : <MissingThumbnail label={label} />}
  </span>
}
