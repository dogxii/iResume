import { Copy, GitBranchPlus } from 'lucide-react'
import { useDeferredValue, useMemo } from 'react'
import { defineMessages, useT } from '../i18n'
import {
  extractKeywords,
  type MatchedKeyword,
  matchKeywords,
} from '../match/keywords'
import type { ResumeDoc } from '../model/types'
import { derive, useApp } from '../store/store'
import { toast } from '../ui/toast'
import type { actions } from './actions'

type Actions = ReturnType<typeof actions>

const M = defineMessages(
  {
    missing: '缺失',
    missingHint: '点击复制',
    partial: '部分匹配',
    partialHint: '相近词',
    covered: '已覆盖',
    coveredHint: '',
    copied: (text: string) => `已复制「${text}」`,
    noClipboard: '无法访问剪贴板',
    derivedFrom: (name: string) => `派生自「${name}」`,
    deletedResume: '已删除的简历',
    deriveHint: '保留原简历，派生副本',
    derive: '派生定制版',
    company: '公司',
    companyPlaceholder: '如：星图科技',
    role: '岗位',
    rolePlaceholder: '如：高级前端工程师',
    jd: '岗位描述（JD）',
    jdPlaceholder: '粘贴职位描述…',
    coverage: (covered: number, total: number) => `覆盖 ${covered}/${total}`,
    copy: '复制',
  },
  {
    missing: 'Missing',
    missingHint: 'Click to copy',
    partial: 'Partial',
    partialHint: 'Similar',
    covered: 'Covered',
    coveredHint: '',
    copied: (text: string) => `Copied “${text}”`,
    noClipboard: 'Can’t access the clipboard',
    derivedFrom: (name: string) => `Based on “${name}”`,
    deletedResume: 'a deleted resume',
    deriveHint: 'Keep original untouched',
    derive: 'Create tailored copy',
    company: 'Company',
    companyPlaceholder: 'e.g. Acme Inc.',
    role: 'Role',
    rolePlaceholder: 'e.g. Senior Frontend Engineer',
    jd: 'Job description',
    jdPlaceholder: 'Paste job description…',
    coverage: (covered: number, total: number) => `${covered}/${total} covered`,
    copy: 'Copy',
  }
)

const GROUPS: MatchedKeyword['coverage'][] = ['missing', 'partial', 'covered']

/** 岗位匹配：粘贴 JD，本地提取关键词，对照简历的覆盖情况 */
export function MatchPanel({
  doc,
  a,
  onDerived,
}: {
  doc: ResumeDoc
  a: Actions
  onDerived(id: string): void
}) {
  const t = useT(M)
  const target = doc.target
  const jd = target?.jd ?? ''
  const deferred = useDeferredValue(doc)
  const keywords = useMemo(() => extractKeywords(jd), [jd])
  const result = useMemo(
    () => matchKeywords(deferred, keywords),
    [deferred, keywords]
  )
  const base = useApp((s) =>
    target?.baseId ? s.docs[target.baseId] : undefined
  )

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast(t.copied(text))
    } catch {
      toast(t.noClipboard)
    }
  }

  return (
    <div className='e-panel e-match'>
      {target?.baseId ? (
        <p className='e-hint'>{t.derivedFrom(base?.name ?? t.deletedResume)}</p>
      ) : (
        <div className='e-match-derive'>
          <p className='e-hint'>{t.deriveHint}</p>
          <button
            type='button'
            className='u-btn is-soft is-sm'
            onClick={() => {
              const copy = derive(doc.id, {
                role: target?.role,
                company: target?.company,
                jd,
              })
              if (copy) onDerived(copy.id)
            }}
          >
            <GitBranchPlus size={14} /> {t.derive}
          </button>
        </div>
      )}
      <div className='e-match-fields'>
        <label>
          <span>{t.company}</span>
          <input
            value={target?.company ?? ''}
            placeholder={t.companyPlaceholder}
            onChange={(e) => a.setTarget({ company: e.currentTarget.value })}
          />
        </label>
        <label>
          <span>{t.role}</span>
          <input
            value={target?.role ?? ''}
            placeholder={t.rolePlaceholder}
            onChange={(e) => a.setTarget({ role: e.currentTarget.value })}
          />
        </label>
      </div>
      <label className='e-match-jd'>
        <span>{t.jd}</span>
        <textarea
          value={jd}
          rows={jd ? 5 : 7}
          placeholder={t.jdPlaceholder}
          onChange={(e) => a.setTarget({ jd: e.currentTarget.value })}
        />
      </label>
      {keywords.length > 0 && (
        <>
          <div className='e-match-score'>
            <div>
              <strong>{result.score}%</strong>
              <span>
                {t.coverage(
                  result.keywords.filter((k) => k.coverage === 'covered')
                    .length,
                  keywords.length
                )}
              </span>
            </div>
            <span className='e-match-bar'>
              <span style={{ width: `${result.score}%` }} />
            </span>
          </div>
          {GROUPS.map((g) => {
            const list = result.keywords.filter((k) => k.coverage === g)
            if (!list.length) return null
            const hint = t[`${g}Hint`]
            return (
              <div key={g} className='e-match-group'>
                <div className='e-row-label'>
                  {t[g]} · {list.length}
                  {hint && <em>{hint}</em>}
                </div>
                <div className={`e-kw is-${g}`}>
                  {list.map((k) =>
                    g === 'covered' ? (
                      <span key={k.key}>{k.label}</span>
                    ) : (
                      <button
                        type='button'
                        key={k.key}
                        onClick={() => void copy(k.label)}
                        title={t.copy}
                      >
                        {k.label}
                        <Copy size={11} />
                      </button>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
