import {
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { defineMessages, useLang, useT } from '../i18n'
import type { ResumeDoc } from '../model/types'
import { ContextMenu } from '../ui/ContextMenu'
import type { Actions } from './actions'
import { ItemMenu, SectionMenu, sectionLabel } from './PaperTools'

const M = defineMessages(
  {
    itemMenu: '条目操作',
    hint: '按住 Shift 右键可用浏览器菜单（拼写检查、粘贴）',
  },
  {
    itemMenu: 'Entry actions',
    hint: 'Shift + right-click for the browser menu (spelling, paste)',
  }
)

/**
 * 纸面上的右键菜单：在条目上是条目菜单，在区块的其他地方是区块菜单。
 * 选中了文字或按住 Shift 时保留浏览器自己的菜单。
 * menu 是要渲染的元素（没打开时为 null）。
 */
export function usePaperMenu(doc: ResumeDoc, a: Actions) {
  const t = useT(M)
  const lang = useLang()
  const [ctx, setCtx] = useState<{
    x: number
    y: number
    sectionId: string
    itemId?: string
  } | null>(null)
  const close = useCallback(() => setCtx(null), [])
  // WebKit 在右键按下后、contextmenu 之前会自动选中光标下的词。
  // 只对原本没有选区的鼠标右键接管菜单，保留手动选区和触摸长按。
  const rightPress = useRef<EventTarget | null>(null)
  const onPointerDownCapture = (e: PointerEvent) => {
    rightPress.current =
      e.pointerType === 'mouse' && e.button === 2 && getSelection()?.isCollapsed
        ? e.target
        : null
  }

  /**
   * 在 el 所属的条目或区块上打开菜单；不在区块里（如页眉）返回 false。
   * 没有鼠标位置时（键盘打开）贴在 el 下方。
   */
  const openAt = (el: HTMLElement, at?: { x: number; y: number }) => {
    const sec = el.closest<HTMLElement>('[data-section]')
    const sectionId = sec?.dataset.section
    if (!sec || !sectionId) return false
    const itemEl = el.closest<HTMLElement>('[data-item]')
    const r = el.getBoundingClientRect()
    setCtx({
      ...(at ?? { x: r.left, y: r.bottom + 4 }),
      sectionId,
      itemId: itemEl && sec.contains(itemEl) ? itemEl.dataset.item : undefined,
    })
    return true
  }
  const onContextMenu = (e: MouseEvent) => {
    const autoSelected = e.button === 2 && rightPress.current === e.target
    rightPress.current = null
    if (e.shiftKey && e.button === 2) return
    const sel = getSelection()
    if (sel && !sel.isCollapsed && !autoSelected) return
    const at =
      e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : undefined
    if (openAt(e.target as HTMLElement, at)) {
      e.preventDefault()
      if (autoSelected && sel && !sel.isCollapsed) sel.removeAllRanges()
    }
  }

  const section = ctx && doc.sections.find((s) => s.id === ctx.sectionId)
  const item = ctx && section?.items.find((i) => i.id === ctx.itemId)
  // 菜单开着时条目或区块没了（例如按了撤销）：关掉，别悄悄变成另一份菜单
  const gone = !!ctx && (!section || (!!ctx.itemId && !item))
  useEffect(() => {
    if (gone) setCtx(null)
  }, [gone])

  const menu =
    ctx && section && !gone ? (
      <ContextMenu
        at={ctx}
        label={item ? t.itemMenu : sectionLabel(section, lang)}
        hint={t.hint}
        onClose={close}
      >
        {item ? (
          <ItemMenu section={section} item={item} a={a} close={close} />
        ) : (
          <SectionMenu doc={doc} section={section} a={a} close={close} />
        )}
      </ContextMenu>
    ) : null

  return { openAt, onPointerDownCapture, onContextMenu, close, menu }
}
