import {
  ArrowLeft,
  Braces,
  ClipboardCopy,
  Download,
  Eye,
  FileDiff,
  FileJson,
  FileText,
  History,
  Lightbulb,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PenLine,
  Printer,
  Redo2,
  SlidersHorizontal,
  Target,
  Undo2,
  X,
} from 'lucide-react'
import {
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import { toJsonResume } from '../export/jsonresume'
import { toMarkdown, toPlainText } from '../export/markdown'
import { defineMessages, useLang, useT } from '../i18n'
import { lint } from '../lint'
import { useLintSettings } from '../lint/settings'
import { toBundle } from '../migrate'
import { computeMarks } from '../model/marks'
import type { ResumeDoc } from '../model/types'
import { type EditApi, EditContext } from '../render/Field'
import { Resume } from '../render/Resume'
import { readLocal, readLocalJSON, writeLocal } from '../store/local'
import {
  flushNow,
  getState,
  ifUnchanged,
  markExported,
  redo,
  undo,
  useApp,
  useSnapshots,
} from '../store/store'
import { pagePx } from '../theme/css'
import type { Theme } from '../theme/types'
import { ContextMenu } from '../ui/ContextMenu'
import { IconButton, MenuItem } from '../ui/controls'
import { Popover } from '../ui/Popover'
import { dismissToasts, toast } from '../ui/toast'
import { useMedia } from '../ui/useMedia'
import { actions } from './actions'
import {
  DESIGN_TABS,
  DesignBody,
  DesignPanel,
  type DesignTab,
  useDesignLabels,
} from './DesignPanel'
import { useItemDrop } from './dragItems'
import { HelpButton, hotkey, ShortcutsDialog, Tips, tipsDone } from './Help'
import { LintRules } from './LintRules'
import { MarksBar, type MarksBase, MarksLayer } from './Marks'
import { MatchPanel } from './Match'
import { FIT_STEPS, FIT_TARGET, type Measure, measurePaper } from './measure'
import { focusTarget, MarginNotes, NotesList } from './Notes'
import { AddSection, Outline } from './Outline'
import { Pages } from './Pages'
import { ItemMenu, paperTools, SectionMenu, sectionLabel } from './PaperTools'
import { download, printResume, safeFilename } from './print'
import { Versions } from './Versions'
import './editor.css'

const ZH_PAGES = ['', '一页', '两页']
const EN_PAGES = ['', 'one page', 'two pages']

const M = defineMessages(
  {
    cantFit: '已经无法再压缩了，试试删减内容',
    fitted: (steps: string[], n: number) =>
      `已压缩到${ZH_PAGES[n]}：调整了${steps.join('、')}`,
    fitPartial: (steps: string[], n: number) =>
      `已尽量压缩（${steps.join('、')}），仍超出${ZH_PAGES[n]}`,
    undoAction: '撤销',
    copied: '纯文本已复制，可直接粘贴到网申表单',
    savedLocal: '已保存到本地',
    notesTitle: (n: number) => `写作建议 · ${n}`,
    export: '导出',
    versions: '历史版本',
    match: '岗位匹配',
    back: '返回简历库',
    docName: '简历名称',
    untitled: '未命名简历',
    saving: '保存中…',
    saveFailed: '保存失败',
    saved: '已保存',
    undo: `撤销 (${hotkey('Z')})`,
    redo: `重做 (${hotkey('Z', true)})`,
    preview: '预览',
    hideOutline: `收起大纲 (${hotkey('\\')})`,
    marks: '修订标记',
    showOutline: `展开大纲 (${hotkey('\\')})`,
    pdfHint: '在打印对话框中选择「存储为 PDF」，文字可选中、可被 ATS 解析',
    jsonTitle: 'iResume 文件（JSON）',
    jsonHint: '完整备份内容与主题，可在任何设备导入',
    copyTitle: '复制纯文本',
    copyHint: '粘贴到网申系统的「简历正文」文本框',
    mdHint: '保留粗体与链接，适合邮件正文或个人主页',
    jsonResumeHint: '通用开放格式，可在其他简历工具中使用',
    pageN: (n: number) => `第 ${n} 页`,
    previewBar: '预览 · 与导出的 PDF 完全一致',
    exportPdf: '导出 PDF',
    backToEdit: '返回编辑',
    design: '设计',
    pageFill: (page: number, pct: number) => `第 ${page} 页已用 ${pct}%`,
    overflow: (pages: number, lines: number) => `${pages} 页 · 多 ${lines} 行`,
    inTarget: (pages: number, pct: number) => `${pages} 页 · ${pct}%`,
    fit: (n: number) => `压缩到${ZH_PAGES[n]}`,
    notes: '建议',
    rules: '批注规则',
    itemMenu: '条目操作',
    statusBar: '页数与建议',
    ctxHint: '按住 Shift 右键可用浏览器菜单（拼写检查、粘贴）',
    hideNotes: `收起建议 (${hotkey('/')})`,
    showNotes: `展开建议 (${hotkey('/')})`,
    notesN: (n: number) => `建议 ${n}`,
    mode: '写作或设计',
    write: '写作',
    modeHint: `切换写作 / 设计（${hotkey('E')}）`,
    backToWrite: '点击回到写作',
  },
  {
    cantFit: 'Can’t compress any further — try trimming some content',
    fitted: (steps: string[], n: number) =>
      `Fits on ${EN_PAGES[n]} — adjusted ${new Intl.ListFormat('en').format(steps)}`,
    fitPartial: (steps: string[], n: number) =>
      `Compressed as far as possible (${steps.join(', ')}), still over ${EN_PAGES[n]}`,
    undoAction: 'Undo',
    copied: 'Plain text copied — ready to paste into application forms',
    savedLocal: 'Saved locally',
    notesTitle: (n: number) => `Writing tips · ${n}`,
    export: 'Export',
    versions: 'Version history',
    match: 'Job match',
    back: 'Back to resumes',
    docName: 'Resume name',
    untitled: 'Untitled resume',
    saving: 'Saving…',
    saveFailed: 'Save failed',
    saved: 'Saved',
    undo: `Undo (${hotkey('Z')})`,
    redo: `Redo (${hotkey('Z', true)})`,
    preview: 'Preview',
    hideOutline: `Hide outline (${hotkey('\\')})`,
    marks: 'Change marks',
    showOutline: `Show outline (${hotkey('\\')})`,
    pdfHint:
      'Choose “Save as PDF” in the print dialog — text stays selectable and ATS-readable',
    jsonTitle: 'iResume file (JSON)',
    jsonHint: 'Full backup of content and theme, importable on any device',
    copyTitle: 'Copy plain text',
    copyHint: 'Paste into the resume text box of online applications',
    mdHint: 'Keeps bold and links — good for emails or a personal site',
    jsonResumeHint: 'Open standard format, usable in other resume tools',
    pageN: (n: number) => `Page ${n}`,
    previewBar: 'Preview · identical to the exported PDF',
    exportPdf: 'Export PDF',
    backToEdit: 'Back to editing',
    design: 'Design',
    pageFill: (page: number, pct: number) => `Page ${page} is ${pct}% full`,
    overflow: (pages: number, lines: number) =>
      `${pages} pages · ${lines} ${lines === 1 ? 'line' : 'lines'} over`,
    inTarget: (pages: number, pct: number) =>
      `${pages} ${pages === 1 ? 'page' : 'pages'} · ${pct}%`,
    fit: (n: number) => `Fit to ${EN_PAGES[n]}`,
    notes: 'Tips',
    rules: 'Tip rules',
    itemMenu: 'Entry actions',
    statusBar: 'Page count and tips',
    ctxHint: 'Shift + right-click for the browser menu (spelling, paste)',
    hideNotes: `Hide tips (${hotkey('/')})`,
    showNotes: `Show tips (${hotkey('/')})`,
    notesN: (n: number) => `Tips ${n}`,
    mode: 'Write or design',
    write: 'Write',
    modeHint: `Switch between writing and design (${hotkey('E')})`,
    backToWrite: 'Click to go back to writing',
  }
)

type PanelId =
  | 'theme'
  | 'layout'
  | 'type'
  | 'color'
  | 'space'
  | 'notes'
  | 'export'
  | 'versions'
  | 'match'
  | 'rules'

const OUTLINE_KEY = 'iresume-outline'
const NOTES_KEY = 'iresume-notes'
/** 左边大纲、右边批注栏的展开状态；用户的选择会被记住 */
function readPane(key: string, fallback: boolean) {
  const saved = readLocal(key)
  return saved === '1' || saved === '0' ? saved === '1' : fallback
}
const writePane = (key: string, open: boolean) =>
  writeLocal(key, open ? '1' : '0')

const MARKS_KEY = 'iresume-marks'
type MarksPref = { on: boolean; base: MarksBase }
/** 修订标记默认关闭；开关与对比基准按简历记住 */
const allMarksPrefs = () => {
  const all = readLocalJSON(MARKS_KEY)
  return (all && typeof all === 'object' ? all : {}) as Record<string, unknown>
}
function readMarksPref(docId: string): MarksPref {
  const p = allMarksPrefs()[docId] as Partial<MarksPref> | undefined
  return p && typeof p.on === 'boolean' && typeof p.base === 'string'
    ? (p as MarksPref)
    : { on: false, base: 'session' }
}
function writeMarksPref(docId: string, pref: MarksPref) {
  writeLocal(MARKS_KEY, JSON.stringify({ ...allMarksPrefs(), [docId]: pref }))
}

export function Editor({ doc, onExit }: { doc: ResumeDoc; onExit(): void }) {
  const t = useT(M)
  const designLabels = useDesignLabels()
  const lang = useLang()
  const a = useMemo(() => actions(doc.id), [doc.id])
  const save = useApp((s) => s.save)
  const hist = useApp((s) => s.history[doc.id])
  const wide = useMedia('(min-width: 1180px)')
  const mobile = useMedia('(max-width: 700px)')
  const [preview, setPreview] = useState(false)
  const [panel, setPanel] = useState<PanelId | null>(null)
  const [active, setActive] = useState<{
    sectionId?: string
    itemId?: string
  } | null>(null)
  const [measure, setMeasure] = useState<Measure | null>(null)
  const [deskW, setDeskW] = useState(1000)
  const [printing, setPrinting] = useState(false)
  // 大纲默认在大屏展开、笔记本尺寸收起
  const [outlineOpen, setOutlineOpen] = useState(() =>
    readPane(OUTLINE_KEY, window.innerWidth >= 1440)
  )
  const [notesOpen, setNotesOpen] = useState(() => readPane(NOTES_KEY, true))
  const [showTips, setShowTips] = useState(() => !tipsDone())
  const [keysOpen, setKeysOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  /** 写作：编辑内容；设计：右侧是设计面板，纸面只读、与面板并排 */
  const [mode, setMode] = useState<'write' | 'design'>('write')
  const [designTab, setDesignTab] = useState<DesignTab>('theme')
  const [previewTheme, setPreviewTheme] = useState<Theme | null>(null)
  const design = mode === 'design' && !mobile && !preview
  const switchMode = (next: 'write' | 'design') => {
    setPanel(null)
    setCtx(null)
    setPreviewTheme(null)
    setMode(next)
  }
  /** 纸面上显示的内容：设计模式下悬停主题时先换上预览 */
  const shown = useMemo(
    () => (design && previewTheme ? { ...doc, theme: previewTheme } : doc),
    [design, previewTheme, doc]
  )
  const paperRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const deskRef = useRef<HTMLDivElement>(null)
  const anchors = useRef<Partial<Record<PanelId, HTMLButtonElement | null>>>({})

  const lintSettings = useLintSettings()
  const notes = useMemo(() => lint(doc, lintSettings), [doc, lintSettings])

  // —— 修订标记 ——
  const sessionBase = useRef(doc)
  const [marksPref, setMarksPrefState] = useState(() => readMarksPref(doc.id))
  const setMarksPref = (p: MarksPref) => {
    setMarksPrefState(p)
    writeMarksPref(doc.id, p)
  }
  const snaps = useSnapshots(doc.id, marksPref.on)
  const baseDoc = !marksPref.on
    ? null
    : marksPref.base === 'session'
      ? sessionBase.current
      : !snaps
        ? null
        : ((marksPref.base === 'export'
            ? snaps.find((x) => x.exported)
            : snaps.find((x) => x.id === marksPref.base)
          )?.doc ?? sessionBase.current)
  const marks = useMemo(
    () => (baseDoc && !preview ? computeMarks(baseDoc, doc, lang) : []),
    [baseDoc, doc, lang, preview]
  )
  const markStep = useRef(-1)
  /** 「上一处 / 下一处」：按页边已经画出的标记从上到下轮换 */
  const stepMark = (dir: 1 | -1) => {
    const bars = [
      ...(stageRef.current?.querySelectorAll<HTMLElement>('.e-mark') ?? []),
    ].sort((p, q) => p.offsetTop - q.offsetTop)
    if (!bars.length) return
    markStep.current = (markStep.current + dir + bars.length) % bars.length
    const bar = bars[markStep.current]
    bar.scrollIntoView({ block: 'center', behavior: 'smooth' })
    bar.classList.remove('is-flash')
    void bar.offsetWidth
    bar.classList.add('is-flash')
  }
  // 离开编辑器时立即写入，不等防抖
  useEffect(() => () => void flushNow(), [])
  useEffect(() => {
    if (!window.location.hash.endsWith('#match')) return
    window.history.replaceState(
      null,
      '',
      window.location.hash.replace(/#match$/, '')
    )
    setPanel('match')
  }, [])
  // 宽屏常驻批注列：列宽固定，出现 / 消失批注时纸面不会忽大忽小
  const rail = wide && !mobile && !preview && !design
  const showMarginNotes = rail && notesOpen
  const outline = wide && !preview && !design && outlineOpen
  const toggleOutline = () =>
    setOutlineOpen((v) => {
      writePane(OUTLINE_KEY, !v)
      return !v
    })
  const toggleNotes = () =>
    setNotesOpen((v) => {
      writePane(NOTES_KEY, !v)
      return !v
    })

  const editApi = useMemo<EditApi>(
    () => ({ update: a.update, focus: (t) => setActive(t) }),
    [a]
  )
  const tools = useMemo(() => paperTools(doc, a), [doc, a])

  // —— 缩放：纸面适应可用宽度（大纲收起 / 展开时宽度会变化） ——
  useLayoutEffect(() => {
    const el = deskRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setDeskW(el.clientWidth))
    ro.observe(el)
    setDeskW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const [pageW] = pagePx(doc.theme.page)
  const notesW = showMarginNotes ? 260 : 0
  const zoom = mobile
    ? 1
    : Math.max(0.5, Math.min(1.1, (deskW - notesW - (wide ? 96 : 48)) / pageW))

  useItemDrop(paperRef, a)

  // —— 测量页数 ——
  useLayoutEffect(() => {
    const paper = paperRef.current?.querySelector<HTMLElement>('.r-paper')
    if (!paper || mobile) return
    const run = () => setMeasure(measurePaper(paper, shown.theme))
    run()
    const ro = new ResizeObserver(run)
    ro.observe(paper)
    void document.fonts?.ready.then(run)
    return () => ro.disconnect()
    // 切换写作 / 设计会换掉纸面元素，要重新挂上观察
  }, [shown, mobile, preview, design])

  const target = lintSettings.pages
  // fill 是总内容 / 单页高度，不算分页时整块挪到下一页留下的空白；页数也要对上
  const fits = (m: Measure) =>
    m.pages <= target && m.fill <= target - 1 + FIT_TARGET
  const fitPages = () => {
    const paper = paperRef.current?.querySelector<HTMLElement>('.r-paper')
    if (!paper) return
    const before = getState().docs[doc.id].theme
    let changed: (typeof FIT_STEPS)[number][] = []
    for (let guard = 0; guard < 80; guard++) {
      const theme = getState().docs[doc.id].theme
      if (fits(measurePaper(paper, theme))) break
      const draft = structuredClone(theme)
      const step = FIT_STEPS.find((s) => s.apply(draft))
      if (!step) break
      if (!changed.includes(step)) changed = [...changed, step]
      flushSync(() => a.theme((t) => Object.assign(t, draft), 'fit'))
    }
    const after = getState().docs[doc.id].theme
    const ok = fits(measurePaper(paper, after))
    const labels = changed.map((s) => s.label[lang])
    if (changed.length === 0) toast(t.cantFit)
    else
      toast(ok ? t.fitted(labels, target) : t.fitPartial(labels, target), {
        label: t.undoAction,
        run: ifUnchanged(doc.id, () =>
          a.update((d) => {
            d.theme = before
          })
        ),
      })
  }

  const exportPdf = () => {
    setPanel(null)
    void flushNow().then(() => markExported(doc.id))
    // 设计模式下正悬停预览别的主题时，分页要按真正的主题重新量
    let m = measure
    if (previewTheme) {
      flushSync(() => setPreviewTheme(null))
      const paper = paperRef.current?.querySelector<HTMLElement>('.r-paper')
      m = paper && !mobile ? measurePaper(paper, doc.theme) : null
    }
    flushSync(() => setPrinting(true))
    printResume(
      doc.theme,
      safeFilename(doc.name),
      () => setPrinting(false),
      m?.pages,
      m?.breaks
    )
  }
  const exportJson = () => {
    setPanel(null)
    download(
      `${safeFilename(doc.name)}.iresume.json`,
      JSON.stringify(toBundle([doc]), null, 2)
    )
  }
  const exportMarkdown = () => {
    setPanel(null)
    download(`${safeFilename(doc.name)}.md`, toMarkdown(doc), 'text/markdown')
  }
  const exportJsonResume = () => {
    setPanel(null)
    download(
      `${safeFilename(doc.name)}.resume.json`,
      JSON.stringify(toJsonResume(doc), null, 2)
    )
  }
  const copyText = async () => {
    setPanel(null)
    try {
      await navigator.clipboard.writeText(toPlainText(doc))
      toast(t.copied)
    } catch {
      download(`${safeFilename(doc.name)}.txt`, toPlainText(doc), 'text/plain')
    }
  }

  const undoDoc = () => {
    dismissToasts()
    undo(doc.id)
  }
  const redoDoc = () => {
    dismissToasts()
    redo(doc.id)
  }

  // —— 快捷键 ——
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        ;(e.shiftKey ? redoDoc : undoDoc)()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redoDoc()
      } else if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        exportPdf()
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void flushNow().then(() => toast(t.savedLocal))
      } else if (mod && e.key === '\\' && wide && !preview) {
        e.preventDefault()
        toggleOutline()
      } else if (mod && e.key === '/' && !mobile && !preview && !design) {
        // 宽屏收放右侧批注栏；中等宽度没有批注栏，就打开建议列表
        e.preventDefault()
        if (rail) toggleNotes()
        else toggle('notes')
      } else if (mod && e.key.toLowerCase() === 'e' && !mobile && !preview) {
        e.preventDefault()
        switchMode(design ? 'write' : 'design')
      } else if (e.key === 'Escape' && preview) {
        setPreview(false)
      } else if (
        e.key === 'Escape' &&
        design &&
        !panel &&
        !keysOpen &&
        !e.defaultPrevented &&
        !isTyping(e.target)
      ) {
        switchMode('write')
      } else if (
        ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') &&
        !design &&
        !preview &&
        !mobile &&
        e.target instanceof HTMLElement &&
        paperRef.current?.contains(e.target)
      ) {
        // 部分浏览器不会把 Shift+F10 变成 contextmenu 事件，这里自己处理
        e.preventDefault()
        const r = e.target.getBoundingClientRect()
        openCtxAt(e.target, r.left, r.bottom + 4)
      } else if (e.key === '?' && !mod && !isTyping(e.target)) {
        e.preventDefault()
        setPanel(null)
        setKeysOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const jump = (target: string) => {
    const paper = paperRef.current
    if (target === 'profile') return focusTarget(paper, 'profile')
    const el = paper?.querySelector<HTMLElement>(
      `[data-section="${CSS.escape(target)}"]`
    )
    if (!el) return
    el.scrollIntoView({ block: 'start', behavior: 'smooth' })
    el.querySelector<HTMLElement>('.r-heading .f')?.focus({
      preventScroll: true,
    })
  }

  const toggle = (id: PanelId) => setPanel((p) => (p === id ? null : id))
  const dockBtn = (id: PanelId, icon: ReactNode, label: string) => (
    <button
      key={id}
      ref={(el) => {
        anchors.current[id] = el
      }}
      type='button'
      className={`e-dock-btn ${panel === id ? 'is-on' : ''}`}
      onClick={() => toggle(id)}
      aria-expanded={panel === id}
    >
      {icon}
      <span>{label}</span>
    </button>
  )

  // —— 右键菜单：条目、区块；选中了文字或按住 Shift 时保留浏览器菜单 ——
  const [ctx, setCtx] = useState<{
    x: number
    y: number
    sectionId: string
    itemId?: string
  } | null>(null)
  const closeCtx = useCallback(() => setCtx(null), [])
  /** 在 el 所属的条目或区块上打开菜单；不在区块里（如页眉）返回 false */
  const openCtxAt = (el: HTMLElement, x: number, y: number) => {
    const sec = el.closest<HTMLElement>('[data-section]')
    const sectionId = sec?.dataset.section
    if (!sec || !sectionId) return false
    const itemEl = el.closest<HTMLElement>('[data-item]')
    setCtx({
      x,
      y,
      sectionId,
      itemId: itemEl && sec.contains(itemEl) ? itemEl.dataset.item : undefined,
    })
    return true
  }
  const openCtx = (e: MouseEvent) => {
    if (e.shiftKey && e.button === 2) return
    const sel = getSelection()
    if (sel && !sel.isCollapsed) return
    const el = e.target as HTMLElement
    // 键盘触发的 contextmenu 没有鼠标坐标，贴着当前元素
    const r = el.getBoundingClientRect()
    const [x, y] =
      e.clientX || e.clientY ? [e.clientX, e.clientY] : [r.left, r.bottom + 4]
    if (openCtxAt(el, x, y)) e.preventDefault()
  }
  const ctxSection = ctx && doc.sections.find((s) => s.id === ctx.sectionId)
  const ctxItem = ctx && ctxSection?.items.find((i) => i.id === ctx.itemId)
  // 菜单开着时条目或区块没了（例如按了撤销）：关掉，别悄悄变成另一份菜单
  const ctxGone = !!ctx && (!ctxSection || (!!ctx.itemId && !ctxItem))
  useEffect(() => {
    if (ctxGone) setCtx(null)
  }, [ctxGone])

  const activeSection =
    active?.itemId === 'profile' ? 'profile' : active?.sectionId

  return (
    <div
      className={`e-app ${preview ? 'is-preview' : ''} ${mobile ? 'is-mobile' : ''}`}
    >
      {!preview && (
        <header className={`e-top ${scrolled ? 'is-scrolled' : ''}`}>
          <div className='e-top-left'>
            <IconButton label={t.back} onClick={onExit}>
              <ArrowLeft size={18} />
            </IconButton>
            {wide && (
              <IconButton
                label={outlineOpen ? t.hideOutline : t.showOutline}
                aria-pressed={outlineOpen}
                onClick={toggleOutline}
              >
                {outlineOpen ? (
                  <PanelLeftClose size={17} />
                ) : (
                  <PanelLeftOpen size={17} />
                )}
              </IconButton>
            )}
            <input
              className='e-docname'
              value={doc.name}
              aria-label={t.docName}
              onChange={(e) => a.rename(e.currentTarget.value)}
              onBlur={(e) => {
                if (!e.currentTarget.value.trim()) a.rename(t.untitled)
              }}
            />
            <span className={`e-save is-${save}`}>
              {save === 'pending'
                ? t.saving
                : save === 'error'
                  ? t.saveFailed
                  : t.saved}
            </span>
          </div>
          {!mobile && (
            <fieldset className='e-mode' aria-label={t.mode} title={t.modeHint}>
              <button
                type='button'
                aria-pressed={!design}
                onClick={() => switchMode('write')}
              >
                <PenLine size={15} /> {t.write}
              </button>
              <button
                type='button'
                aria-pressed={design}
                onClick={() => switchMode('design')}
              >
                <Palette size={15} /> {t.design}
              </button>
            </fieldset>
          )}
          <div className='e-top-right'>
            <IconButton label={t.undo} disabled={!hist?.undo} onClick={undoDoc}>
              <Undo2 size={17} />
            </IconButton>
            {!mobile && (
              <IconButton
                label={t.redo}
                disabled={!hist?.redo}
                onClick={redoDoc}
              >
                <Redo2 size={17} />
              </IconButton>
            )}
            <button
              ref={(el) => {
                anchors.current.match = el
              }}
              type='button'
              className={`u-btn is-ghost is-md e-match-btn ${panel === 'match' ? 'is-on' : ''}`}
              aria-label={t.match}
              aria-expanded={panel === 'match'}
              onClick={() => toggle('match')}
            >
              <Target size={16} />
              {!mobile && (doc.target?.company || doc.target?.role || t.match)}
            </button>
            <Popover
              anchor={anchors.current.match ?? null}
              open={panel === 'match'}
              onClose={() => setPanel(null)}
              align='end'
              title={t.match}
            >
              {!mobile && <div className='u-pop-title'>{t.match}</div>}
              <MatchPanel
                doc={doc}
                a={a}
                onDerived={(id) => {
                  setPanel(null)
                  window.location.hash = `/edit/${id}#match`
                }}
              />
            </Popover>
            <IconButton
              label={t.marks}
              aria-pressed={marksPref.on}
              className={marksPref.on ? 'is-on' : ''}
              onClick={() => setMarksPref({ ...marksPref, on: !marksPref.on })}
            >
              <FileDiff size={17} />
            </IconButton>
            <button
              ref={(el) => {
                anchors.current.versions = el
              }}
              type='button'
              className={`u-icon-btn ${panel === 'versions' ? 'is-on' : ''}`}
              aria-label={t.versions}
              title={t.versions}
              aria-expanded={panel === 'versions'}
              onClick={() => toggle('versions')}
            >
              <History size={17} />
            </button>
            <Popover
              anchor={anchors.current.versions ?? null}
              open={panel === 'versions'}
              onClose={() => setPanel(null)}
              align='end'
              title={t.versions}
              className='is-versions'
            >
              {!mobile && <div className='u-pop-title'>{t.versions}</div>}
              <Versions doc={doc} onDone={() => setPanel(null)} />
            </Popover>
            {!mobile && (
              <IconButton
                label={t.preview}
                onClick={() => {
                  setPanel(null)
                  setPreview(true)
                }}
              >
                <Eye size={17} />
              </IconButton>
            )}
            <button
              ref={(el) => {
                anchors.current.export = el
              }}
              type='button'
              className='u-btn is-primary is-md'
              onClick={() => toggle('export')}
            >
              <Download size={15} /> {mobile ? '' : t.export}
            </button>
            <Popover
              anchor={anchors.current.export ?? null}
              open={panel === 'export'}
              onClose={() => setPanel(null)}
              align='end'
              title={t.export}
            >
              <div className='u-menu is-wide' role='menu'>
                <MenuItem
                  icon={<Printer size={16} />}
                  hint={hotkey('P')}
                  onClick={exportPdf}
                >
                  <b>PDF</b>
                  <small>{t.pdfHint}</small>
                </MenuItem>
                <MenuItem icon={<FileJson size={16} />} onClick={exportJson}>
                  <b>{t.jsonTitle}</b>
                  <small>{t.jsonHint}</small>
                </MenuItem>
                <div className='u-menu-sep' />
                <MenuItem icon={<ClipboardCopy size={16} />} onClick={copyText}>
                  <b>{t.copyTitle}</b>
                  <small>{t.copyHint}</small>
                </MenuItem>
                <MenuItem
                  icon={<FileText size={16} />}
                  onClick={exportMarkdown}
                >
                  <b>Markdown</b>
                  <small>{t.mdHint}</small>
                </MenuItem>
                <MenuItem
                  icon={<Braces size={16} />}
                  onClick={exportJsonResume}
                >
                  <b>JSON Resume</b>
                  <small>{t.jsonResumeHint}</small>
                </MenuItem>
              </div>
            </Popover>
          </div>
        </header>
      )}

      {marksPref.on && !preview && (
        <MarksBar
          count={marks.length}
          base={marksPref.base}
          snapshots={snaps ?? []}
          onBase={(base) => {
            markStep.current = -1
            setMarksPref({ ...marksPref, base })
          }}
          onStep={stepMark}
          onClose={() => setMarksPref({ ...marksPref, on: false })}
        />
      )}
      <div className='e-body'>
        {wide && !preview && !design && (
          <Outline
            doc={doc}
            a={a}
            active={activeSection}
            onJump={jump}
            collapsed={!outlineOpen}
          />
        )}
        <div
          className='e-desk'
          ref={deskRef}
          onScroll={(e) => {
            const on = e.currentTarget.scrollTop > 4
            if (on !== scrolled) setScrolled(on)
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget)
              (document.activeElement as HTMLElement | null)?.blur()
          }}
        >
          <div
            className='e-stage'
            ref={stageRef}
            style={{ paddingRight: notesW }}
          >
            {showMarginNotes && (
              <div className='e-notes-head' style={{ marginRight: -notesW }}>
                <div className='e-notes-bar'>
                  <span>
                    <Lightbulb size={14} />{' '}
                    {notes.length ? t.notesN(notes.length) : t.notes}
                  </span>
                  <button
                    ref={(el) => {
                      anchors.current.rules = el
                    }}
                    type='button'
                    className='u-icon-btn'
                    aria-label={t.rules}
                    title={t.rules}
                    aria-expanded={panel === 'rules'}
                    onClick={() => toggle('rules')}
                  >
                    <SlidersHorizontal size={15} />
                  </button>
                  <IconButton label={t.hideNotes} onClick={toggleNotes}>
                    <PanelRightClose size={15} />
                  </IconButton>
                </div>
              </div>
            )}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: 键盘用 Esc 或快捷键回到写作 */}
            <div
              className={`e-paper ${preview && measure && !mobile ? 'is-paged' : ''} ${design ? 'is-design' : ''}`}
              ref={paperRef}
              style={{ zoom }}
              title={design ? t.backToWrite : undefined}
              onClick={design ? () => switchMode('write') : undefined}
              onContextMenu={design || preview || mobile ? undefined : openCtx}
            >
              {preview ? (
                <>
                  <div className={measure && !mobile ? 'e-measure' : ''}>
                    <Resume doc={doc} />
                  </div>
                  {measure && !mobile && <Pages doc={doc} measure={measure} />}
                </>
              ) : design ? (
                <Resume doc={shown} />
              ) : (
                <EditContext.Provider value={editApi}>
                  <Resume
                    doc={doc}
                    tools={tools}
                    className={mobile ? 'r-fluid' : ''}
                  />
                </EditContext.Provider>
              )}
              {!mobile &&
                !preview &&
                measure &&
                measure.pages > 1 &&
                measure.frames.slice(1).flatMap((frames, i) =>
                  frames.map((f, j) => (
                    <div
                      key={`${i}-${f.left}`}
                      className='e-pagebreak'
                      style={{ top: f.from, left: f.left, width: f.width }}
                    >
                      {j === frames.length - 1 && <span>{t.pageN(i + 2)}</span>}
                    </div>
                  ))
                )}
            </div>
            {marksPref.on && !preview && (
              <MarksLayer
                marks={marks}
                paper={paperRef.current}
                stage={stageRef.current}
                layoutKey={`${zoom}|${outlineOpen}`}
                onRevert={(m) => a.update((d) => m.revert(d))}
              />
            )}
            {showMarginNotes && (
              <MarginNotes
                notes={notes}
                paper={paperRef.current}
                stage={stageRef.current}
                layoutKey={`${zoom}|${doc.updatedAt}`}
                active={active?.itemId}
                onDismiss={a.dismiss}
                onOpen={(t) => focusTarget(paperRef.current, t)}
              />
            )}
          </div>
          {!preview && !design && !outline && (
            <div className='e-inline-add'>
              <AddSection doc={doc} a={a} />
            </div>
          )}
        </div>
        {rail && !notesOpen && (
          <button
            type='button'
            className='e-notes-tab'
            aria-label={t.showNotes}
            title={t.showNotes}
            onClick={toggleNotes}
          >
            <Lightbulb size={15} />
            {notes.length > 0 && <span>{notes.length}</span>}
          </button>
        )}
        {design && (
          <DesignPanel
            doc={doc}
            a={a}
            tab={designTab}
            onTab={setDesignTab}
            onPreview={setPreviewTheme}
          />
        )}
      </div>

      {preview ? (
        <div className='e-preview-bar'>
          <span>{t.previewBar}</span>
          <button
            type='button'
            className='u-btn is-ghost is-sm'
            onClick={exportPdf}
          >
            <Printer size={14} /> {t.exportPdf}
          </button>
          <button
            type='button'
            className='u-btn is-primary is-sm'
            onClick={() => setPreview(false)}
          >
            <X size={14} /> {t.backToEdit} <kbd>Esc</kbd>
          </button>
        </div>
      ) : (
        <div
          className={`e-dock ${mobile ? '' : 'is-status'}`}
          role='toolbar'
          aria-label={mobile ? t.design : t.statusBar}
        >
          {mobile &&
            DESIGN_TABS.map(({ id, Icon }) =>
              dockBtn(id, <Icon size={16} />, designLabels[id])
            )}
          {!mobile && measure && (
            <>
              <span
                className={`e-fit ${measure.pages > target ? 'is-over' : ''}`}
                title={t.pageFill(
                  measure.pages,
                  Math.round((measure.fill - measure.pages + 1) * 100)
                )}
              >
                {measure.pages > target
                  ? t.overflow(measure.pages, measure.overflowLines)
                  : t.inTarget(
                      measure.pages,
                      Math.min(
                        100,
                        Math.round((measure.fill - measure.pages + 1) * 100)
                      )
                    )}
              </span>
              {measure.pages > target && (
                <button type='button' className='e-dock-fit' onClick={fitPages}>
                  {t.fit(target)}
                </button>
              )}
            </>
          )}
          {!rail && !design && (
            <>
              <span className='e-dock-sep' />
              {dockBtn(
                'notes',
                <Lightbulb size={16} />,
                notes.length ? t.notesN(notes.length) : t.notes
              )}
            </>
          )}
        </div>
      )}
      {/* 手机上的设计面板：从底部 Dock 打开（桌面上在设计模式的侧栏里） */}
      {DESIGN_TABS.map(({ id }) => (
        <Popover
          key={id}
          anchor={anchors.current[id] ?? null}
          open={panel === id}
          onClose={() => setPanel(null)}
          title={designLabels[id]}
        >
          <DesignBody tab={id} doc={doc} a={a} />
        </Popover>
      ))}
      {/* 中等宽度没有批注栏：建议从底部状态条打开 */}
      <Popover
        anchor={anchors.current.notes ?? null}
        open={panel === 'notes'}
        onClose={() => setPanel(null)}
        placement='top'
        align='center'
        title={t.notesTitle(notes.length)}
      >
        {!mobile && (
          <div className='u-pop-title'>{t.notesTitle(notes.length)}</div>
        )}
        <NotesList
          notes={notes}
          onRules={() => setPanel('rules')}
          onDismiss={a.dismiss}
          onOpen={(target) => {
            setPanel(null)
            focusTarget(paperRef.current, target)
          }}
        />
      </Popover>
      {ctx && ctxSection && !ctxGone && (
        <ContextMenu
          at={ctx}
          label={ctxItem ? t.itemMenu : sectionLabel(ctxSection, lang)}
          hint={t.ctxHint}
          onClose={closeCtx}
        >
          {ctxItem ? (
            <ItemMenu
              section={ctxSection}
              item={ctxItem}
              a={a}
              close={closeCtx}
            />
          ) : (
            <SectionMenu
              doc={doc}
              section={ctxSection}
              a={a}
              close={closeCtx}
            />
          )}
        </ContextMenu>
      )}
      <Popover
        anchor={anchors.current.rules ?? anchors.current.notes ?? null}
        open={panel === 'rules'}
        onClose={() => setPanel(null)}
        placement={showMarginNotes ? 'bottom' : 'top'}
        align={showMarginNotes ? 'end' : 'center'}
        title={t.rules}
      >
        <LintRules locale={doc.locale} />
      </Popover>
      {!preview && !mobile && !design && (
        <div className='e-help'>
          {showTips && <Tips onDone={() => setShowTips(false)} />}
          <HelpButton onClick={() => setKeysOpen(true)} />
        </div>
      )}
      <ShortcutsDialog
        open={keysOpen}
        onClose={() => setKeysOpen(false)}
        onShowTips={() => {
          setKeysOpen(false)
          setShowTips(true)
        }}
      />
      {printing &&
        createPortal(
          <div className='print-root' aria-hidden>
            <Resume doc={doc} />
          </div>,
          document.body
        )}
    </div>
  )
}

/** 焦点在可编辑文字里时，「?」是要输入的字符 */
function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  // 不能用 [contenteditable]：工具条是 contenteditable="false"，在那里按 ? 也应打开面板
  return !!(el?.isContentEditable || el?.closest?.('input, textarea, select'))
}
