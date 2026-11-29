import { Columns3, Palette, Ruler, Sparkles, Type } from 'lucide-react'
import type { ReactNode } from 'react'
import { defineMessages, useT } from '../i18n'
import type { ResumeDoc } from '../model/types'
import type { Theme } from '../theme/types'
import type { Actions } from './actions'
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
    hint: '鼠标停在主题上可以先看效果；点纸面回到写作',
  },
  {
    label: 'Design',
    theme: 'Theme',
    layout: 'Layout',
    type: 'Type',
    color: 'Color',
    space: 'Spacing',
    hint: 'Hover a theme to preview it; click the page to go back to writing',
  }
)

const ICONS: Record<DesignTab, ReactNode> = {
  theme: <Sparkles size={15} />,
  layout: <Columns3 size={15} />,
  type: <Type size={15} />,
  color: <Palette size={15} />,
  space: <Ruler size={15} />,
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
  const body: Record<DesignTab, ReactNode> = {
    theme: <ThemeGallery doc={doc} a={a} onPreview={onPreview} />,
    layout: <LayoutPanel doc={doc} a={a} />,
    type: <TypePanel doc={doc} a={a} />,
    color: <ColorPanel doc={doc} a={a} />,
    space: <SpacePanel doc={doc} a={a} />,
  }
  return (
    <aside className='e-design' aria-label={t.label}>
      <div className='e-design-tabs' role='tablist' aria-label={t.label}>
        {(Object.keys(ICONS) as DesignTab[]).map((id) => (
          <button
            key={id}
            type='button'
            role='tab'
            id={`e-design-tab-${id}`}
            aria-selected={tab === id}
            aria-controls='e-design-body'
            className={tab === id ? 'is-on' : ''}
            onClick={() => onTab(id)}
          >
            {ICONS[id]}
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
        {body[tab]}
      </div>
      <p className='e-design-hint'>{t.hint}</p>
    </aside>
  )
}
