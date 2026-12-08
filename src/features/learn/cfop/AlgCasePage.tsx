import { useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '../../../components/layout/icons'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { Field, FieldLabel } from '../../../components/ui/field'
import { Input } from '../../../components/ui/input'
import { casesOfSet, getCase, getGroupName, isAlgSetId, neighbourCases, stickeringOfSet, type AlgCase } from '../../../data/algs'
import type { LearnStatus } from '../../../lib/types'
import { FormulaDiagram } from '../FormulaDiagram'
import { FormulaPreview } from '../FormulaPreview'
import { LearnNav } from '../LearnNav'
import { FORMULA_LANDING } from '../learnNavigation'
import { AlgText, FORMULA_STATUS_LABEL, saveAlgProgress, useAlgProgressMap } from '../shared'

const STATUSES = Object.entries(FORMULA_STATUS_LABEL).map(([value, label]) => ({ value, label }))

export default function AlgCasePage() {
  const { set, caseId } = useParams()
  const algCase = caseId ? getCase(caseId) : undefined
  if (!set || !isAlgSetId(set)) return <Navigate to={FORMULA_LANDING} replace />
  if (!algCase || algCase.set !== set) return <Navigate to={`/learn/${set}`} replace />
  return <AlgCaseContent key={algCase.id} algCase={algCase} />
}

function AlgCaseContent({ algCase }: { algCase: AlgCase }) {
  const progressMap = useAlgProgressMap()
  const progress = progressMap.get(algCase.id)
  const [selected, setSelected] = useState<number | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [savedCustom, setSavedCustom] = useState<string | null>(null)
  const [copied, setCopied] = useState<{ id: number | 'custom'; ok: boolean } | null>(null)
  const copyRequest = useRef(0)
  const customField = useRef<HTMLInputElement>(null)
  const { set, algs } = algCase
  const stickering = algCase.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
  const chosenIndex = selected ?? (algs[progress?.chosenAlg ?? 0] ? progress?.chosenAlg ?? 0 : 0)
  const customAlg = savedCustom ?? progress?.customAlg?.trim() ?? ''
  const customInput = draft ?? customAlg
  const status = progress?.status ?? 'unknown'
  const { prev, next } = neighbourCases(algCase.id)
  const groupName = getGroupName(set, algCase.group)
  const groupCases = casesOfSet(set).filter((c) => c.group === algCase.group)
  const chooseAlg = (index: number) => {
    if (index === chosenIndex) return
    setSelected(index)
    void saveAlgProgress(algCase.id, { chosenAlg: index })
  }
  const saveCustom = (custom: string, trigger: HTMLElement | null) => {
    if (trigger === document.activeElement) customField.current?.focus()
    setDraft(null)
    setSavedCustom(custom)
    void saveAlgProgress(algCase.id, { customAlg: custom || undefined })
  }
  const copy = async (id: number | 'custom', alg: string) => {
    const request = ++copyRequest.current
    setCopied(null)
    let ok = false
    try {
      await navigator.clipboard.writeText(alg)
      ok = true
    } catch {
      // The formula text stays selectable when clipboard access is unavailable.
    }
    if (request === copyRequest.current) setCopied({ id, ok })
  }
  const copyButton = (id: number | 'custom', alg: string, label: string) => (
    <Button variant="ghost" className="min-h-11" aria-label={`Sao chép ${label}`} onClick={() => void copy(id, alg)}>
      {copied?.id === id && copied.ok ? 'Đã chép' : 'Sao chép'}
    </Button>
  )

  return (
    <div className="learn-page formula-page" lang="vi">
      <LearnNav />
      <header className="formula-heading">
        <div className="formula-title"><h1>{algCase.name}</h1><p lang="en">{groupName}</p></div>
        <nav className="flex flex-wrap gap-1" aria-label="Điều hướng trường hợp">
          <Button asChild variant="ghost" className="min-h-11"><Link to={`/learn/${set}`}>Về {set.toUpperCase()}</Link></Button>
          {prev && <Button asChild variant="outline" size="icon" className="min-h-11 min-w-11"><Link to={`/learn/${set}/${prev.id}`} aria-label={`Trường hợp trước: ${prev.name}`} title={prev.name}><ChevronLeftIcon /></Link></Button>}
          {next && <Button asChild variant="outline" size="icon" className="min-h-11 min-w-11"><Link to={`/learn/${set}/${next.id}`} aria-label={`Trường hợp sau: ${next.name}`} title={next.name}><ChevronRightIcon /></Link></Button>}
        </nav>
      </header>
      <div className="formula-detail-grid">
        <section aria-labelledby="formula-variants-title" className="min-w-0">
          <header className="formula-group-heading">
            <h2 id="formula-variants-title">Công thức</h2>
            <p className="formula-meta">{set === 'f2l' ? 'Khe trước phải (FR)' : 'Nhìn từ U, mặt F ở dưới hình'}</p>
          </header>
          <div className="formula-variants">
            {algs.map((alg, i) => (
              <article key={i} className="formula-variant" data-selected={i === chosenIndex}>
                <FormulaDiagram alg={alg} stickering={stickering} lastLayer={set !== 'f2l'} label={`${algCase.name}, cách cầm cho công thức ${i + 1}`} />
                <div className="formula-variant-body">
                  <h3 className="formula-meta">Công thức {i + 1}{i === chosenIndex && algs.length > 1 && ' · Ưu tiên'}</h3>
                  <AlgText alg={alg} className="formula-sequence" />
                  <div className="formula-actions">
                    {algs.length > 1 && <Button variant="outline" className="min-h-11 aria-disabled:opacity-50" aria-disabled={i === chosenIndex} tabIndex={i === chosenIndex ? -1 : undefined} aria-label={`Ưu tiên công thức ${i + 1}`} onClick={() => chooseAlg(i)}>Ưu tiên</Button>}
                    {copyButton(i, alg, `công thức ${i + 1}`)}
                    <Button type="button" variant="ghost" className="min-h-11" aria-label={`${preview === i ? 'Ẩn' : 'Xem'} 3D công thức ${i + 1}`} aria-expanded={preview === i} aria-controls={preview === i ? `formula-preview-${i}` : undefined} onClick={() => setPreview(preview === i ? null : i)}>{preview === i ? 'Ẩn 3D' : 'Xem 3D'}</Button>
                  </div>
                </div>
                {preview === i && <FormulaPreview id={`formula-preview-${i}`} alg={alg} stickering={stickering} label={`Khối 3D: ${algCase.name}, công thức ${i + 1}`} />}
              </article>
            ))}
          </div>
        </section>
        <div className="formula-settings">
          <section aria-labelledby="formula-custom-title">
            <header className="formula-group-heading"><h2 id="formula-custom-title">Công thức riêng</h2></header>
            {customAlg && <div className="formula-custom-preview">
              <p className="formula-meta">Được dùng khi luyện tập · Không có hình đối chiếu</p>
              <AlgText alg={customAlg} className="formula-sequence" />
              <div className="formula-actions">{copyButton('custom', customAlg, 'công thức riêng')}</div>
            </div>}
            <form className="grid min-w-0 gap-2" onSubmit={(event) => { event.preventDefault(); if (draft !== null) saveCustom(draft.trim(), (event.nativeEvent as SubmitEvent).submitter) }}>
              <Field><FieldLabel htmlFor="custom-algorithm" className="sr-only">Công thức riêng</FieldLabel>
                <Input ref={customField} id="custom-algorithm" autoCapitalize="off" spellCheck={false} className="min-h-11 font-mono text-base" placeholder="VD: R U R' U'" value={customInput} onChange={(event) => setDraft(event.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-1">
                <Button type="submit" variant="outline" className="min-h-11" disabled={draft === null}>Lưu</Button>
                {customAlg && <Button type="button" variant="ghost" className="min-h-11" onClick={(event) => saveCustom('', event.currentTarget)}>Bỏ công thức riêng</Button>}
              </div>
            </form>
          </section>
          <section>
            <header className="formula-group-heading"><h2>Tiến độ</h2></header>
            <NavbarDropdown label="Tiến độ học" value={status} options={STATUSES} onChange={(value) => void saveAlgProgress(algCase.id, { status: value as LearnStatus })} />
          </section>
        </div>
      </div>
      <p role="status" className={copied && !copied.ok ? 'formula-meta' : 'sr-only'}>{copied ? (copied.ok ? 'Đã sao chép công thức.' : 'Không thể sao chép tự động. Bạn có thể bôi đen công thức và sao chép thủ công.') : ''}</p>
      {groupCases.length > 1 && <nav aria-labelledby="formula-related-title">
        <header className="formula-group-heading"><h2 id="formula-related-title">Cùng nhóm</h2></header>
        <div className="formula-related">
          {groupCases.map((c) => <Link key={c.id} to={`/learn/${set}/${c.id}`} className="learn-group flex min-h-11 min-w-0 items-center" data-active={c.id === algCase.id} aria-current={c.id === algCase.id ? 'page' : undefined}>{c.name}</Link>)}
        </div>
      </nav>}
    </div>
  )
}
