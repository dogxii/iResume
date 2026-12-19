import {
  Columns3,
  type LucideIcon,
  Palette,
  PenLine,
  Ruler,
  Sparkles,
  Type,
} from 'lucide-react'
import { type KeyboardEvent, useRef } from 'react'
import { defineMessages, useT } from '../i18n'
import type { ResumeDoc } from '../model/types'
import type { Theme } from '../theme/types'
import type { Actions } from './actions'
import { hotkey } from './Help'
import {
  ColorPanel,
  LayoutPanel,
  SpacePanel,
  ThemeGallery,
  TypePanel,
} from './ThemePanels'

export type DesignTab = 'theme' | 'layout' | 'type' | 'color' | 'space'

const M = defineMessages(
  {
    label: '设计',
    theme: '主题',
    layout: '版式',
    type: '字体',
    color: '颜色',
    space: '间距',
    write: '写作',
    mode: '写作或设计',
    modeHint: `切换写作 / 设计（${hotkey('E')}）`,
  },
  {
    label: 'Design',
    theme: 'Theme',
    layout: 'Layout',
    type: 'Type',
    color: 'Color',
    space: 'Spacing',
    write: 'Write',
    mode: 'Write or design',
    modeHint: `Switch between writing and design (${hotkey('E')})`,
  }
)

/** 设计的几组：桌面上是设计栏的标签页，手机上是底部 Dock 的按钮 */
export const DESIGN_TABS: { id: DesignTab; Icon: LucideIcon }[] = [
  { id: 'theme', Icon: Sparkles },
  { id: 'layout', Icon: Columns3 },
  { id: 'type', Icon: Type },
  { id: 'color', Icon: Palette },
  { id: 'space', Icon: Ruler },
]
export const useDesignLabels = () => useT(M)

/** 顶栏中间的「写作 / 设计」切换 */
export function ModeSwitch({
  design,
  onChange,
}: {
  design: boolean
  onChange(mode: 'write' | 'design'): void
}) {
  const t = useT(M)
  return (
    <fieldset className='e-mode' aria-label={t.mode} title={t.modeHint}>
      <button
        type='button'
        aria-pressed={!design}
        onClick={() => onChange('write')}
      >
        <PenLine size={15} /> {t.write}
      </button>
      <button
        type='button'
        aria-pressed={design}
        onClick={() => onChange('design')}
      >
        <Palette size={15} /> {t.label}
      </button>
    </fieldset>
  )
}

export function DesignBody({
  tab,
  doc,
  a,
  onPreview,
}: {
  tab: DesignTab
  doc: ResumeDoc
  a: Actions
  onPreview?(theme: Theme | null): void
}) {
  if (tab === 'theme')
    return <ThemeGallery doc={doc} a={a} onPreview={onPreview} />
  const Panel = {
    layout: LayoutPanel,
    type: TypePanel,
    color: ColorPanel,
    space: SpacePanel,
  }[tab]
  return <Panel doc={doc} a={a} />
}

/**
 * 设计模式的右侧栏：与纸面并排，不盖住它。
 * 主题卡片悬停时通过 onPreview 让纸面先换上看看，移开恢复。
 */
export function DesignPanel({
  doc,
  a,
  tab,
  onTab,
  onPreview,
}: {
  doc: ResumeDoc
  a: Actions
  tab: DesignTab
  onTab(tab: DesignTab): void
  onPreview(theme: Theme | null): void
}) {
  const t = useT(M)
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onTabKey = (e: KeyboardEvent, index: number) => {
    let next = -1
    if (e.key === 'ArrowRight') next = (index + 1) % DESIGN_TABS.length
    else if (e.key === 'ArrowLeft')
      next = (index - 1 + DESIGN_TABS.length) % DESIGN_TABS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = DESIGN_TABS.length - 1
    if (next < 0) return
    e.preventDefault()
    const id = DESIGN_TABS[next].id
    onTab(id)
    tabs.current[id]?.focus()
  }
  return (
    <aside className='e-design' aria-label={t.label}>
      <div className='e-design-tabs' role='tablist' aria-label={t.label}>
        {DESIGN_TABS.map(({ id, Icon }, index) => (
          <button
            key={id}
            ref={(el) => {
              tabs.current[id] = el
            }}
            type='button'
            role='tab'
            id={`e-design-tab-${id}`}
            aria-selected={tab === id}
            aria-controls='e-design-body'
            tabIndex={tab === id ? 0 : -1}
            className={tab === id ? 'is-on' : ''}
            onClick={() => onTab(id)}
            onKeyDown={(e) => onTabKey(e, index)}
          >
            <Icon size={15} />
            <span>{t[id]}</span>
          </button>
        ))}
      </div>
      <div
        className='e-design-body'
        id='e-design-body'
        role='tabpanel'
        aria-labelledby={`e-design-tab-${tab}`}
      >
        <DesignBody tab={tab} doc={doc} a={a} onPreview={onPreview} />
      </div>
    </aside>
  )
}
