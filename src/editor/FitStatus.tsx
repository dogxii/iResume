import type { RefObject } from 'react'
import { flushSync } from 'react-dom'
import { defineMessages, useLang, useT } from '../i18n'
import { useLintSettings } from '../lint/settings'
import { changedSince, getState } from '../store/store'
import { toast } from '../ui/toast'
import type { Actions } from './actions'
import { FIT_STEPS, FIT_TARGET, type Measure, measurePaper } from './measure'

const ZH_PAGES = ['', '一页', '两页']
const EN_PAGES = ['', 'one page', 'two pages']

const M = defineMessages(
  {
    pageFill: (page: number, pct: number) => `第 ${page} 页已用 ${pct}%`,
    overflow: (pages: number, lines: number) => `${pages} 页 · 多 ${lines} 行`,
    inTarget: (pages: number, pct: number) => `${pages} 页 · ${pct}%`,
    fit: (n: number) => `压缩到${ZH_PAGES[n]}`,
    cantFit: '已经无法再压缩了，试试删减内容',
    fitted: (steps: string[], n: number) =>
      `已压缩到${ZH_PAGES[n]}：调整了${steps.join('、')}`,
    fitPartial: (steps: string[], n: number) =>
      `已尽量压缩（${steps.join('、')}），仍超出${ZH_PAGES[n]}`,
    undo: '撤销',
  },
  {
    pageFill: (page: number, pct: number) => `Page ${page} is ${pct}% full`,
    overflow: (pages: number, lines: number) =>
      `${pages} pages · ${lines} ${lines === 1 ? 'line' : 'lines'} over`,
    inTarget: (pages: number, pct: number) =>
      `${pages} ${pages === 1 ? 'page' : 'pages'} · ${pct}%`,
    fit: (n: number) => `Fit to ${EN_PAGES[n]}`,
    cantFit: 'Can’t compress any further — try trimming some content',
    fitted: (steps: string[], n: number) =>
      `Fits on ${EN_PAGES[n]} — adjusted ${new Intl.ListFormat('en').format(steps)}`,
    fitPartial: (steps: string[], n: number) =>
      `Compressed as far as possible (${steps.join(', ')}), still over ${EN_PAGES[n]}`,
    undo: 'Undo',
  }
)

/** 底部状态条上的页数：超出目标页数时变红，并提供一键压缩 */
export function FitStatus({
  docId,
  a,
  measure,
  paper,
}: {
  docId: string
  a: Actions
  measure: Measure
  paper: RefObject<HTMLElement | null>
}) {
  const t = useT(M)
  const lang = useLang()
  const target = useLintSettings().pages
  // fill 是总内容 / 单页高度，不算分页时整块挪到下一页留下的空白；页数也要对上
  const fits = (m: Measure) =>
    m.pages <= target && m.fill <= target - 1 + FIT_TARGET

  /** 按 FIT_STEPS 逐步收紧主题，每一步都重新量，直到放得下或没得再收 */
  const fitPages = () => {
    const el = paper.current?.querySelector<HTMLElement>('.r-paper')
    if (!el) return
    const theme = () => getState().docs[docId].theme
    const before = theme()
    let changed: (typeof FIT_STEPS)[number][] = []
    for (let guard = 0; guard < 80; guard++) {
      if (fits(measurePaper(el, theme()))) break
      const draft = structuredClone(theme())
      const step = FIT_STEPS.find((s) => s.apply(draft))
      if (!step) break
      if (!changed.includes(step)) changed = [...changed, step]
      flushSync(() => a.theme((th) => Object.assign(th, draft), 'fit'))
    }
    if (changed.length === 0) return toast(t.cantFit)
    const labels = changed.map((s) => s.label[lang])
    const ok = fits(measurePaper(el, theme()))
    toast(ok ? t.fitted(labels, target) : t.fitPartial(labels, target), {
      label: t.undo,
      run: () =>
        a.update((d) => {
          d.theme = before
        }),
      stale: changedSince(docId),
    })
  }

  const over = measure.pages > target
  const pct = Math.round((measure.fill - measure.pages + 1) * 100)
  return (
    <>
      <span
        className={`e-fit ${over ? 'is-over' : ''}`}
        title={t.pageFill(measure.pages, pct)}
      >
        {over
          ? t.overflow(measure.pages, measure.overflowLines)
          : t.inTarget(measure.pages, Math.min(100, pct))}
      </span>
      {over && (
        <button type='button' className='e-dock-fit' onClick={fitPages}>
          {t.fit(target)}
        </button>
      )}
    </>
  )
}
