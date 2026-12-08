import { FormulaDiagram } from './FormulaDiagram'
import { FormulaPreview } from './FormulaPreview'
import type { FormulaState } from './formulaPattern'

export function FormulaStage({ label, lastLayer, ...state }: FormulaState & { label: string; lastLayer?: boolean }) {
  return (
    <div className="formula-stage">
      <FormulaPreview {...state} label={`${label}, khối 3D. Phím mũi tên để xoay, Home để về góc ban đầu`} />
      <FormulaDiagram {...state} lastLayer={lastLayer} label={`${label}, hình 2D`} />
    </div>
  )
}
