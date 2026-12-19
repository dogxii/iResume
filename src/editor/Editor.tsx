import {
  ArrowLeft,
  Download,
  Eye,
  FileDiff,
  History,
  Lightbulb,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  Printer,
  Redo2,
  SlidersHorizontal,
  Target,
  Undo2,
  X,
} from 'lucide-react'
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import { defineMessages, useT } from '../i18n'
import { lint } from '../lint'
import { useLintSettings } from '../lint/settings'
import type { ResumeDoc } from '../model/types'
import { type EditApi, EditContext } from '../render/Field'
import { Resume } from '../render/Resume'
import { readLocal, writeLocal } from '../store/local'
import { flushNow, markExported, redo, undo, useApp } from '../store/store'
import { pagePx } from '../theme/css'
import type { Theme } from '../theme/types'
import { IconButton } from '../ui/controls'
import { Popover } from '../ui/Popover'
import { pruneToasts, toast } from '../ui/toast'
import { scrollBehavior, useMedia } from '../ui/useMedia'
import { actions } from './actions'
import {
  DESIGN_TABS,
  DesignBody,
  DesignPanel,
  type DesignTab,
  ModeSwitch,
  useDesignLabels,
} from './DesignPanel'
import { useItemDrop } from './dragItems'
import { ExportMenu } from './ExportMenu'
import { FitStatus } from './FitStatus'
import { HelpButton, hotkey, ShortcutsDialog, Tips, tipsDone } from './Help'
import { LintRules } from './LintRules'
import { MarksBar, MarksLayer, useMarks } from './Marks'
import { MatchPanel } from './Match'
import { type Measure, measurePaper } from './measure'
import { focusTarget, MarginNotes, NotesList } from './Notes'
import { AddSection, Outline } from './Outline'
import { Pages } from './Pages'
import { usePaperMenu } from './PaperMenu'
import { paperTools } from './PaperTools'
import { printResume, safeFilename } from './print'
import { Versions } from './Versions'
import './editor.css'

const M = defineMessages(
  {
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
    pageN: (n: number) => `第 ${n} 页`,
    previewBar: '预览',
    exportPdf: '导出 PDF',
    backToEdit: '返回编辑',
    notes: '建议',
    rules: '批注规则',
    statusBar: '页数与建议',
    hideNotes: `收起建议 (${hotkey('/')})`,
    showNotes: `展开建议 (${hotkey('/')})`,
    notesN: (n: number) => `建议 ${n}`,
    backToWrite: '点击回到写作',
  },
  {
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
    pageN: (n: number) => `Page ${n}`,
    previewBar: 'Preview',
    exportPdf: 'Export PDF',
    backToEdit: 'Back to editing',
    notes: 'Tips',
    rules: 'Tip rules',
    statusBar: 'Page count and tips',
    hideNotes: `Hide tips (${hotkey('/')})`,
    showNotes: `Show tips (${hotkey('/')})`,
    notesN: (n: number) => `Tips ${n}`,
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
function usePane(key: string, fallback: () => boolean) {
  const [open, setOpen] = useState(() => {
    const saved = readLocal(key)
    return saved === '1' || saved === '0' ? saved === '1' : fallback()
  })
  const toggle = () =>
    setOpen((v) => {
      writeLocal(key, v ? '0' : '1')
      return !v
    })
  return [open, toggle] as const
}

export function Editor({ doc, onExit }: { doc: ResumeDoc; onExit(): void }) {
  const t = useT(M)
  const designLabels = useDesignLabels()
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
  const [outlineOpen, toggleOutline] = usePane(
    OUTLINE_KEY,
    () => window.innerWidth >= 1440
  )
  const [notesOpen, toggleNotes] = usePane(NOTES_KEY, () => true)
  const [showTips, setShowTips] = useState(() => !tipsDone())
  const [keysOpen, setKeysOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  /** 写作：编辑内容；设计：右侧是设计面板，纸面只读、与面板并排 */
  const [mode, setMode] = useState<'write' | 'design'>('write')
  const [designTab, setDesignTab] = useState<DesignTab>('theme')
  const [previewTheme, setPreviewTheme] = useState<Theme | null>(null)
  const design = mode === 'design' && !mobile && !preview
  const paperRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const deskRef = useRef<HTMLDivElement>(null)
  const anchors = useRef<Partial<Record<PanelId, HTMLButtonElement | null>>>({})
  const marks = useMarks(doc, preview, stageRef)
  const paperMenu = usePaperMenu(doc, a)
  const switchMode = (next: 'write' | 'design') => {
    setPanel(null)
    paperMenu.close()
    setPreviewTheme(null)
    setMode(next)
  }
  /** 纸面上显示的内容：设计模式下悬停主题时先换上预览 */
  const shown = useMemo(
    () => (design && previewTheme ? { ...doc, theme: previewTheme } : doc),
    [design, previewTheme, doc]
  )

  const lintSettings = useLintSettings()
  const notes = useMemo(() => lint(doc, lintSettings), [doc, lintSettings])

  // 离开编辑器时立即写入，不等防抖
  useEffect(() => () => void flushNow(), [])
  useEffect(() => {
    document.title = `${doc.name.trim() || t.untitled} · iResume`
  }, [doc.name, t.untitled])
  useEffect(() => {
    if (!window.location.hash.endsWith('#match')) return
    window.history.replaceState(
      null,
      '',
      window.location.hash.replace(/#match$/, '')
    )
    setPanel('match')
  }, [])
  // 宽屏写作时两侧常驻大纲与批注列；批注列宽固定，出现 / 消失批注时纸面不会忽大忽小
  const rail = wide && !preview && !design
  const showMarginNotes = rail && notesOpen
  const outline = rail && outlineOpen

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

  // 内容一变，「撤销」类提示就过时了（包括自己按了撤销）
  useEffect(() => pruneToasts(), [doc])

  // —— 快捷键 ——
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        ;(e.shiftKey ? redo : undo)(doc.id)
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo(doc.id)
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
        !document.querySelector('dialog[open]') &&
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
        paperMenu.openAt(e.target)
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
    el.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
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
          {!mobile && <ModeSwitch design={design} onChange={switchMode} />}
          <div className='e-top-right'>
            <IconButton
              label={t.undo}
              disabled={!hist?.undo}
              onClick={() => undo(doc.id)}
            >
              <Undo2 size={17} />
            </IconButton>
            {!mobile && (
              <IconButton
                label={t.redo}
                disabled={!hist?.redo}
                onClick={() => redo(doc.id)}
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
              {!mobile && (
                <span>
                  {doc.target?.company || doc.target?.role || t.match}
                </span>
              )}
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
              aria-pressed={marks.on}
              className={marks.on ? 'is-on' : ''}
              onClick={marks.toggle}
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
              aria-label={t.export}
              title={mobile ? t.export : undefined}
              aria-expanded={panel === 'export'}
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
              <ExportMenu
                doc={doc}
                onPdf={exportPdf}
                onDone={() => setPanel(null)}
              />
            </Popover>
          </div>
        </header>
      )}

      {marks.on && !preview && (
        <MarksBar
          count={marks.marks.length}
          base={marks.base}
          snapshots={marks.snapshots}
          onBase={marks.setBase}
          onStep={marks.step}
          onClose={marks.toggle}
        />
      )}
      <div className='e-body'>
        {rail && (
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
                  <IconButton
                    ref={(el) => {
                      anchors.current.rules = el
                    }}
                    label={t.rules}
                    aria-expanded={panel === 'rules'}
                    onClick={() => toggle('rules')}
                  >
                    <SlidersHorizontal size={15} />
                  </IconButton>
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
              onPointerDownCapture={
                design || preview || mobile
                  ? undefined
                  : paperMenu.onPointerDownCapture
              }
              onContextMenu={
                design || preview || mobile
                  ? undefined
                  : paperMenu.onContextMenu
              }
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
            {marks.on && !preview && (
              <MarksLayer
                marks={marks.marks}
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
          aria-label={mobile ? designLabels.label : t.statusBar}
        >
          {mobile &&
            DESIGN_TABS.map(({ id, Icon }) =>
              dockBtn(id, <Icon size={16} />, designLabels[id])
            )}
          {!mobile && measure && (
            <FitStatus
              docId={doc.id}
              a={a}
              measure={measure}
              paper={paperRef}
            />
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
      {paperMenu.menu}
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
