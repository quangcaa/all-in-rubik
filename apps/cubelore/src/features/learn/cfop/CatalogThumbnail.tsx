import { stickeringOfSet, type AlgCase } from '@rubik/shared/data/algs'
import { FormulaDiagram, type FormulaColorMap } from '@rubik/shared/formula/FormulaDiagram'
import { isLegacySet } from '../learnNavigation'

export function catalogVisual(entry: AlgCase, alg: string | undefined) {
  const { puzzle, set, setup } = entry
  if (!alg) return undefined
  const legacy = isLegacySet(puzzle, set)
  const stickering = entry.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
  if (legacy) return { puzzle, alg, stickering, lastLayer: set !== 'f2l' }
  // The generated catalog includes a setup only when the listed algorithms solve it.
  if (setup !== undefined) return { puzzle, setup, stickering, run: alg }
  return undefined
}

export function CatalogThumbnail({ entry, label, colorMap }: { entry: AlgCase; label: string; colorMap?: FormulaColorMap }) {
  const visual = catalogVisual(entry, entry.algs[0])
  return visual ? <FormulaDiagram {...visual} colorMap={colorMap} label={label} /> : <span className="catalog-no-thumbnail" aria-hidden="true">—</span>
}
