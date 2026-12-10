import { useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '@rubik/shared/components/layout/icons'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { Button } from '@rubik/shared/components/ui/button'
import { Field, FieldLabel } from '@rubik/shared/components/ui/field'
import { Input } from '@rubik/shared/components/ui/input'
import { casesOfSet, getCase, getGroupName, neighbourCases, stickeringOfSet, type AlgCase } from '@rubik/shared/data/algs'
import type { LearnStatus } from '@rubik/shared/lib/types'
import { trainerHref } from '../../trainer/practice'
import { FormulaStage } from '../FormulaStage'
import { LearnWorkspace } from '../LearnNav'
import { FORMULA_LANDING, isLegacySet } from '../learnNavigation'
import { AlgText, FORMULA_STATUS_LABEL, saveAlgProgress, useAlgProgressMap } from '../shared'

const STATUSES = Object.entries(FORMULA_STATUS_LABEL).map(([value, label]) => ({ value, label }))

export default function AlgCasePage() {
  const { set, caseId } = useParams()
  const algCase = caseId ? getCase(caseId) : undefined
  if (!set || !isLegacySet('3x3', set)) return <Navigate to={FORMULA_LANDING} replace />
  if (!algCase || algCase.puzzle !== '3x3' || algCase.set !== set) return <Navigate to={`/learn/${set}`} replace />
  return <AlgCaseContent key={algCase.id} algCase={algCase} />
}

function AlgCaseContent({ algCase }: { algCase: AlgCase }) {
  const progressMap = useAlgProgressMap()
  const progress = progressMap.get(algCase.id)
  const [selected, setSelected] = useState<number | null>(null)
  const [view, setView] = useState<number | null>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [savedCustom, setSavedCustom] = useState<string | null>(null)
  const [copied, setCopied] = useState<{ id: number | 'custom'; ok: boolean } | null>(null)
  const copyRequest = useRef(0)
  const customField = useRef<HTMLInputElement>(null)
  const { set, algs } = algCase
  const stickering = algCase.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
  const chosenIndex = selected ?? (algs[progress?.chosenAlg ?? 0] ? progress?.chosenAlg ?? 0 : 0)
  const viewIndex = view ?? chosenIndex
  const customAlg = savedCustom ?? progress?.customAlg?.trim() ?? ''
  const customInput = draft ?? customAlg
  const status = progress?.status ?? 'unknown'
  const { prev, next } = neighbourCases(algCase.id)
  const groupName = getGroupName(set, algCase.group)
  const groupCases = casesOfSet(set).filter((c) => c.group === algCase.group)
  const chooseAlg = (index: number) => {
    if (index === chosenIndex) return
    setSelected(index)
    setView(index)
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
    <LearnWorkspace controls={
      <nav className="formula-case-nav" aria-label="Điều hướng trường hợp">
        <Button asChild variant="ghost"><Link to={`/learn/${set}`}>Về {set.toUpperCase()}</Link></Button>
        {prev && <Button asChild variant="outline" size="icon"><Link to={`/learn/${set}/${prev.id}`} aria-label={`Trường hợp trước: ${prev.name}`} title={prev.name}><ChevronLeftIcon /></Link></Button>}
        {next && <Button asChild variant="outline" size="icon"><Link to={`/learn/${set}/${next.id}`} aria-label={`Trường hợp sau: ${next.name}`} title={next.name}><ChevronRightIcon /></Link></Button>}
      </nav>
    }>
      <header className="formula-heading">
        <div className="formula-title"><h1>{algCase.name}</h1><p lang="en">{groupName}</p></div>
        <Button asChild variant="outline"><Link to={trainerHref(set, algCase.id)}>Luyện {algCase.name}</Link></Button>
      </header>
      <div className="formula-detail">
        <div className="formula-stage-column">
          <FormulaStage alg={algs[viewIndex]} stickering={stickering} lastLayer={set !== 'f2l'} label={`${algCase.name}, công thức ${viewIndex + 1}`} />
          <p className="formula-meta">{set === 'f2l' ? 'Khe trước phải (FR)' : 'Nhìn từ U, mặt F ở dưới hình'}</p>
        </div>
        <div className="formula-content">
          <section aria-labelledby="formula-variants-title" className="min-w-0">
            <header className="formula-group-heading">
              <h2 id="formula-variants-title">Công thức</h2>
              {algs.length > 1 && <p className="formula-meta">{algs.length} cách · Chọn để xem trên khối</p>}
            </header>
            <div className="formula-variants">
              {algs.map((alg, i) => (
                <article key={i} className="formula-variant" data-selected={i === chosenIndex} data-viewing={i === viewIndex}>
                  <div className="formula-variant-body">
                    {algs.length > 1 && (
                      <button type="button" className="formula-variant-view" aria-pressed={i === viewIndex} aria-label={`Xem công thức ${i + 1}`} onClick={() => setView(i)}>
                        <span className="formula-variant-index" aria-hidden="true">{i + 1}</span>
                        Công thức {i + 1}{i === chosenIndex && <span className="formula-badge">Ưu tiên</span>}
                      </button>
                    )}
                    <AlgText alg={alg} className="formula-sequence" />
                  </div>
                  <div className="formula-actions">
                    {algs.length > 1 && <Button variant="outline" className="min-h-11 aria-disabled:opacity-50" aria-disabled={i === chosenIndex} tabIndex={i === chosenIndex ? -1 : undefined} aria-label={`Ưu tiên công thức ${i + 1}`} onClick={() => chooseAlg(i)}>Ưu tiên</Button>}
                    {copyButton(i, alg, `công thức ${i + 1}`)}
                  </div>
                </article>
              ))}
            </div>
          </section>
          <div className="formula-settings">
            <section aria-labelledby="formula-custom-title">
              <header className="formula-group-heading"><h2 id="formula-custom-title">Công thức riêng</h2></header>
              {customAlg && <div className="formula-custom-preview">
                <p className="formula-meta">Lưu để tra cứu · Trang Luyện tập dùng công thức có sẵn</p>
                <AlgText alg={customAlg} className="formula-sequence" />
                <div className="formula-actions">{copyButton('custom', customAlg, 'công thức riêng')}</div>
              </div>}
              <form className="formula-custom-form" onSubmit={(event) => { event.preventDefault(); if (draft !== null) saveCustom(draft.trim(), (event.nativeEvent as SubmitEvent).submitter) }}>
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
          <p role="status" className={copied && !copied.ok ? 'formula-meta' : 'sr-only'}>{copied ? (copied.ok ? 'Đã sao chép công thức.' : 'Không thể sao chép tự động. Bạn có thể bôi đen công thức và sao chép thủ công.') : ''}</p>
          {groupCases.length > 1 && <nav aria-labelledby="formula-related-title">
            <header className="formula-group-heading"><h2 id="formula-related-title">Cùng nhóm</h2></header>
            <div className="formula-related">
              {groupCases.map((c) => <Link key={c.id} to={`/learn/${set}/${c.id}`} className="learn-group flex min-h-11 min-w-0 items-center" data-active={c.id === algCase.id} aria-current={c.id === algCase.id ? 'page' : undefined}>{c.name}</Link>)}
            </div>
          </nav>}
        </div>
      </div>
    </LearnWorkspace>
  )
}
