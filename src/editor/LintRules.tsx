import { RotateCcw } from 'lucide-react'
import { defineMessages, type Lang, useLang, useT } from '../i18n'
import {
  isRecommended,
  type LintSettings,
  RECOMMENDED,
  RULES,
  setLintSettings,
  useLintSettings,
} from '../lint/settings'
import type { Locale } from '../model/types'
import { Button, Segmented, Slider, Toggle } from '../ui/controls'

type Rule = (typeof RULES)[number]

const M = defineMessages(
  {
    title: '批注规则',
    rules: '检查这些问题',
    limits: '阈值',
    long: '要点最长',
    longN: (n: number) => `${n} 字`,
    maxBullets: '每段经历最多',
    maxBulletsN: (n: number) => `${n} 条要点`,
    pages: '目标页数',
    pagesHint: '超过目标页数时，底部的页数会变红并提供压缩',
    one: '一页',
    two: '两页',
    reset: '恢复推荐设置',
    note: '设置对所有简历生效，只存在这台设备上。',
  },
  {
    title: 'Tip rules',
    rules: 'Check for',
    limits: 'Limits',
    long: 'Longest bullet',
    longN: (n: number) => `${n} characters`,
    maxBullets: 'Bullets per role',
    maxBulletsN: (n: number) => `up to ${n}`,
    pages: 'Target length',
    pagesHint:
      'Past the target, the page count turns red and offers to compress',
    one: 'One page',
    two: 'Two pages',
    reset: 'Restore recommended',
    note: 'Applies to every resume and stays on this device.',
  }
)

const RULE_LABELS: Record<Lang, Record<Rule, string>> = {
  zh: {
    quantify: '缺少量化结果',
    'weak-verb': '弱动词开头（参与、负责……）',
    long: '要点过长',
    'too-many': '要点过多',
    'first-person': '第一人称（我、本人）',
    'no-date': '缺少时间',
    'bad-date': '无法识别的日期',
    order: '经历不是倒序',
    punctuation: '句末标点不统一',
    'summary-long': '简介过长',
    contact: '联系方式不完整',
    photo: '英文简历放了照片',
  },
  en: {
    quantify: 'No measurable result',
    'weak-verb': 'Weak opening verb (helped, assisted…)',
    long: 'Long bullets',
    'too-many': 'Too many bullets',
    'first-person': 'First person (I, my)',
    'no-date': 'Missing dates',
    'bad-date': 'Unrecognized dates',
    order: 'Experience not in reverse order',
    punctuation: 'Inconsistent end punctuation',
    'summary-long': 'Long summary',
    contact: 'Incomplete contact info',
    photo: 'Photo on an English resume',
  },
}

const LONG_RANGE: Record<Locale, [number, number, number]> = {
  zh: [30, 150, 5],
  en: [60, 240, 10],
}

/** 批注规则设置：每条规则一个开关，加上几个阈值 */
export function LintRules({ locale }: { locale: Locale }) {
  const t = useT(M)
  const labels = RULE_LABELS[useLang()]
  const s = useLintSettings()
  const set = (patch: Partial<LintSettings>) =>
    setLintSettings({ ...s, ...patch })
  const [min, max, step] = LONG_RANGE[locale]
  return (
    <div className='e-rules'>
      <div className='u-pop-title'>{t.title}</div>
      <div className='e-rules-group'>
        <div className='u-field-label'>{t.pages}</div>
        <Segmented
          label={t.pages}
          value={String(s.pages)}
          options={[
            { value: '1', label: t.one },
            { value: '2', label: t.two },
          ]}
          onChange={(v) => set({ pages: v === '2' ? 2 : 1 })}
        />
        <p className='e-rules-hint'>{t.pagesHint}</p>
      </div>
      <div className='e-rules-group'>
        <div className='u-field-label'>{t.rules}</div>
        {RULES.map((rule) => (
          <Toggle
            key={rule}
            label={labels[rule]}
            checked={!s.off.includes(rule)}
            onChange={(on) =>
              set({
                off: on
                  ? s.off.filter((r) => r !== rule)
                  : [...s.off, rule].sort(
                      (x, y) =>
                        RULES.indexOf(x as Rule) - RULES.indexOf(y as Rule)
                    ),
              })
            }
          />
        ))}
      </div>
      <div className='e-rules-group'>
        <div className='u-field-label'>{t.limits}</div>
        <Slider
          label={t.long}
          value={s.long[locale]}
          min={min}
          max={max}
          step={step}
          format={t.longN}
          onChange={(v) => set({ long: { ...s.long, [locale]: v } })}
        />
        <Slider
          label={t.maxBullets}
          value={s.maxBullets}
          min={3}
          max={10}
          step={1}
          format={t.maxBulletsN}
          onChange={(v) => set({ maxBullets: v })}
        />
      </div>
      <div className='e-rules-foot'>
        <span>{t.note}</span>
        <Button
          size='sm'
          disabled={isRecommended(s)}
          onClick={() => setLintSettings(RECOMMENDED)}
        >
          <RotateCcw size={13} /> {t.reset}
        </Button>
      </div>
    </div>
  )
}
