import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  AtSign,
  Check,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  MoreHorizontal,
  PenLine,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { defineMessages, useLang, useT } from '../i18n'
import { CONTACT_META, KIND_META } from '../model/defaults'
import type {
  ContactKind,
  Item,
  Locale,
  ResumeDoc,
  Section,
} from '../model/types'
import { requestFocus, revealField } from '../render/Field'
import type { Tools } from '../render/Resume'
import { changedSince, undo } from '../store/store'
import { MenuItem } from '../ui/controls'
import { Popover } from '../ui/Popover'
import { toast } from '../ui/toast'
import type { Actions } from './actions'
import { startItemDrag } from './dragItems'

const M = defineMessages(
  {
    deleted: (title: string) => `已删除「${title}」`,
    undo: '撤销',
    add: (row: boolean) => `添加${row ? '一行' : '一条'}`,
    more: '更多',
    layout: '排版',
    entries: '经历条目',
    rows: '分类行（技能）',
    text: '段落 / 列表',
    hideSection: '在简历中隐藏',
    deleteSection: '删除区块',
    drag: '拖动排序',
    moveUp: '上移',
    moveDown: '下移',
    insertBelow: '在下方插入',
    showItem: (row: boolean) => `在简历中显示${row ? '这一行' : '这一条'}`,
    hideItem: (row: boolean) => `隐藏${row ? '这一行' : '这一条'}（保留内容）`,
    deleteItem: (row: boolean) => `删除${row ? '这一行' : '这一条'}`,
    itemMenu: '更多操作',
    addField: '添加',
    location: '城市',
    links: '链接',
    tags: '技术栈 / 关键词',
    bullet: '要点',
    insertAbove: '在上方插入',
    duplicate: '复制一份',
    rename: '改名',
    moveSectionUp: '区块上移',
    moveSectionDown: '区块下移',
    contacts: '联系方式',
    photo: '照片',
    changePhoto: '更换照片',
    removePhoto: '移除照片',
    photoFailed: '无法读取这张图片，请换一张再试',
    addLabel: '添加',
    removeLabel: '移除',
    emptyContact: (label: string) => `（空的${label}）`,
    emptyHint: '空的联系方式不会出现在导出的简历里。',
  },
  {
    deleted: (title: string) => `Deleted “${title}”`,
    undo: 'Undo',
    add: (row: boolean) => `Add ${row ? 'row' : 'entry'}`,
    more: 'More',
    layout: 'Layout',
    entries: 'Entries',
    rows: 'Grouped rows (skills)',
    text: 'Paragraph / list',
    hideSection: 'Hide from resume',
    deleteSection: 'Delete section',
    drag: 'Drag to reorder',
    moveUp: 'Move up',
    moveDown: 'Move down',
    insertBelow: 'Insert below',
    showItem: (row: boolean) => `Show this ${row ? 'row' : 'entry'} on resume`,
    hideItem: (row: boolean) =>
      `Hide this ${row ? 'row' : 'entry'} (content is kept)`,
    deleteItem: (row: boolean) => `Delete this ${row ? 'row' : 'entry'}`,
    itemMenu: 'More actions',
    addField: 'Add',
    location: 'Location',
    links: 'Links',
    tags: 'Tech stack / keywords',
    bullet: 'Bullet',
    insertAbove: 'Insert above',
    duplicate: 'Duplicate',
    rename: 'Rename',
    moveSectionUp: 'Move section up',
    moveSectionDown: 'Move section down',
    contacts: 'Contacts',
    photo: 'Photo',
    changePhoto: 'Change photo',
    removePhoto: 'Remove photo',
    photoFailed: 'Couldn’t read that image — try another one',
    addLabel: 'Add',
    removeLabel: 'Remove',
    emptyContact: (label: string) => `(${label}, empty)`,
    emptyHint: 'Empty contacts won’t appear in the exported resume.',
  }
)

const keep = (e: React.MouseEvent) => e.preventDefault()

/** 纸面上的悬停工具：区块页边工具条、条目工具条、页眉工具。 */
export function paperTools(doc: ResumeDoc, a: Actions): Tools {
  return {
    header: () => <HeaderTools doc={doc} a={a} />,
    section: (s) => <SectionTools doc={doc} section={s} a={a} />,
    item: (s, item, index) => (
      <ItemTools section={s} item={item} index={index} a={a} />
    ),
  }
}

function SectionTools({
  doc,
  section,
  a,
}: {
  doc: ResumeDoc
  section: Section
  a: Actions
}) {
  const t = useT(M)
  const more = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <div className='e-sec-tools' onMouseDown={keep} contentEditable={false}>
      <button
        type='button'
        aria-label={t.add(section.layout === 'rows')}
        title={t.add(section.layout === 'rows')}
        onClick={() => a.addItem(section.id)}
      >
        <Plus size={14} />
      </button>
      <button
        ref={more}
        type='button'
        aria-label={t.more}
        title={t.more}
        aria-haspopup='menu'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={14} />
      </button>
      <Popover
        anchor={more.current}
        open={open}
        onClose={() => setOpen(false)}
        title={section.title}
      >
        <SectionMenu
          doc={doc}
          section={section}
          a={a}
          close={() => setOpen(false)}
        />
      </Popover>
    </div>
  )
}

/** 区块菜单：改名、移动、换排版、隐藏、删除（页边「⋯」与右键共用） */
export function SectionMenu({
  doc,
  section,
  a,
  close,
}: {
  doc: ResumeDoc
  section: Section
  a: Actions
  close(): void
}) {
  const t = useT(M)
  const lang = useLang()
  const at = doc.sections.indexOf(section)
  const run = (f: () => void) => () => {
    close()
    f()
  }
  return (
    <div className='u-menu' role='menu'>
      <MenuItem
        icon={<Plus size={15} />}
        onClick={run(() => a.addItem(section.id))}
      >
        {t.add(section.layout === 'rows')}
      </MenuItem>
      <MenuItem
        icon={<PenLine size={15} />}
        onClick={run(() => requestFocus(`${section.id}:title`))}
      >
        {t.rename}
      </MenuItem>
      <MenuItem
        icon={<ArrowUp size={15} />}
        disabled={at <= 0}
        onClick={run(() => a.moveSection(section.id, at - 1))}
      >
        {t.moveSectionUp}
      </MenuItem>
      <MenuItem
        icon={<ArrowDown size={15} />}
        disabled={at === doc.sections.length - 1}
        onClick={run(() => a.moveSection(section.id, at + 1))}
      >
        {t.moveSectionDown}
      </MenuItem>
      <div className='u-menu-sep' />
      <div className='u-menu-label'>{t.layout}</div>
      {(['entries', 'rows', 'text'] as const).map((layout) => (
        <MenuItem
          key={layout}
          role='menuitemradio'
          aria-checked={section.layout === layout}
          icon={
            section.layout === layout ? (
              <Check size={15} />
            ) : (
              <span className='u-menu-blank' />
            )
          }
          onClick={run(() => a.setLayout(section.id, layout))}
        >
          {t[layout]}
        </MenuItem>
      ))}
      <div className='u-menu-sep' />
      <MenuItem
        icon={<EyeOff size={15} />}
        onClick={run(() => a.toggleSection(section.id))}
      >
        {t.hideSection}
      </MenuItem>
      <MenuItem
        icon={<Trash2 size={15} />}
        danger
        onClick={run(() => {
          a.removeSection(section.id)
          toast(t.deleted(sectionLabel(section, lang)), {
            label: t.undo,
            run: () => undo(doc.id),
            stale: changedSince(doc.id),
          })
        })}
      >
        {t.deleteSection}
      </MenuItem>
    </div>
  )
}

function ItemTools({
  section,
  item,
  index,
  a,
}: {
  section: Section
  item: Item
  index: number
  a: Actions
}) {
  const t = useT(M)
  const more = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <div className='e-item-tools' onMouseDown={keep} contentEditable={false}>
      {section.items.length > 1 && (
        // 键盘用户用「⋯」菜单或 Shift+F10 里的上移 / 下移
        <span
          className='e-drag'
          draggable
          title={t.drag}
          aria-hidden
          // 工具条的 mousedown 会 preventDefault（保留文字焦点），那样 Firefox 无法开始拖动
          onMouseDown={(e) => e.stopPropagation()}
          onDragStart={(e) => startItemDrag(e, section.id, item.id)}
        >
          <GripVertical size={13} />
        </span>
      )}
      <button
        type='button'
        aria-label={t.insertBelow}
        title={t.insertBelow}
        onClick={() => a.addItem(section.id, index + 1)}
      >
        <Plus size={13} />
      </button>
      <button
        ref={more}
        type='button'
        aria-label={t.itemMenu}
        title={t.itemMenu}
        aria-haspopup='menu'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={13} />
      </button>
      <Popover
        anchor={more.current}
        open={open}
        onClose={() => setOpen(false)}
        title={t.itemMenu}
      >
        <ItemMenu
          section={section}
          item={item}
          a={a}
          close={() => setOpen(false)}
        />
      </Popover>
    </div>
  )
}

/** 条目菜单：添加平时不占位的字段、移动、插入、复制、隐藏、删除（工具条「⋯」与右键共用） */
export function ItemMenu({
  section,
  item,
  a,
  close,
}: {
  section: Section
  item: Item
  a: Actions
  close(): void
}) {
  const t = useT(M)
  const row = section.layout === 'rows'
  const at = section.items.indexOf(item)
  const run = (f: () => void) => () => {
    close()
    f()
  }
  const missing =
    section.layout === 'entries'
      ? (
          [
            ['location', !item.location.trim()],
            ['links', item.links.length === 0],
            ['tags', !item.tags.trim()],
            ['bullet', !item.bullets.some((b) => b.trim())],
          ] as const
        ).filter(([, empty]) => empty)
      : []
  return (
    <div className='u-menu' role='menu'>
      {missing.length > 0 && (
        <>
          <div className='u-menu-label'>{t.addField}</div>
          {missing.map(([field]) => (
            <MenuItem
              key={field}
              icon={<Plus size={15} />}
              onClick={run(() =>
                revealField(`${item.id}:${field === 'bullet' ? 'b:0' : field}`)
              )}
            >
              {t[field]}
            </MenuItem>
          ))}
          <div className='u-menu-sep' />
        </>
      )}
      <MenuItem
        icon={<ArrowUp size={15} />}
        disabled={at === 0}
        onClick={run(() => a.moveItem(section.id, item.id, -1))}
      >
        {t.moveUp}
      </MenuItem>
      <MenuItem
        icon={<ArrowDown size={15} />}
        disabled={at === section.items.length - 1}
        onClick={run(() => a.moveItem(section.id, item.id, 1))}
      >
        {t.moveDown}
      </MenuItem>
      <div className='u-menu-sep' />
      <MenuItem
        icon={<ArrowUpToLine size={15} />}
        onClick={run(() => a.addItem(section.id, at))}
      >
        {t.insertAbove}
      </MenuItem>
      <MenuItem
        icon={<ArrowDownToLine size={15} />}
        onClick={run(() => a.addItem(section.id, at + 1))}
      >
        {t.insertBelow}
      </MenuItem>
      <MenuItem
        icon={<Copy size={15} />}
        onClick={run(() => a.duplicateItem(section.id, item.id))}
      >
        {t.duplicate}
      </MenuItem>
      <div className='u-menu-sep' />
      <MenuItem
        icon={item.hidden ? <Eye size={15} /> : <EyeOff size={15} />}
        onClick={run(() => a.toggleItem(section.id, item.id))}
      >
        {item.hidden ? t.showItem(row) : t.hideItem(row)}
      </MenuItem>
      <MenuItem
        icon={<Trash2 size={15} />}
        danger
        onClick={run(() => a.removeItem(section.id, item.id))}
      >
        {t.deleteItem(row)}
      </MenuItem>
    </div>
  )
}

const CONTACT_KINDS = Object.keys(CONTACT_META) as ContactKind[]

function HeaderTools({ doc, a }: { doc: ResumeDoc; a: Actions }) {
  const t = useT(M)
  const lang = useLang()
  const btn = useRef<HTMLButtonElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const empty = doc.profile.contacts.filter((c) => !c.value.trim())
  return (
    <div className='e-head-tools' onMouseDown={keep} contentEditable={false}>
      <button
        ref={btn}
        type='button'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <AtSign size={13} /> {t.contacts}
      </button>
      <button type='button' onClick={() => file.current?.click()}>
        <ImagePlus size={13} /> {doc.profile.photo ? t.changePhoto : t.photo}
      </button>
      {doc.profile.photo && (
        <button
          type='button'
          aria-label={t.removePhoto}
          title={t.removePhoto}
          onClick={() => a.setPhoto('')}
        >
          <X size={13} />
        </button>
      )}
      <input
        ref={file}
        type='file'
        accept='image/*'
        hidden
        onChange={async (e) => {
          const f = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (!f) return
          try {
            a.setPhoto(await downscale(f))
          } catch {
            toast(t.photoFailed)
          }
        }}
      />
      <Popover
        anchor={btn.current}
        open={open}
        onClose={() => setOpen(false)}
        title={t.contacts}
      >
        <div className='u-menu' role='menu'>
          <div className='u-menu-label'>{t.addLabel}</div>
          {CONTACT_KINDS.map((k) => (
            <MenuItem
              key={k}
              onClick={() => {
                a.addContact(k)
                setOpen(false)
              }}
            >
              {CONTACT_META[k].label[lang]}
            </MenuItem>
          ))}
          {doc.profile.contacts.length > 0 && <div className='u-menu-sep' />}
          {doc.profile.contacts.length > 0 && (
            <div className='u-menu-label'>{t.removeLabel}</div>
          )}
          {doc.profile.contacts.map((c) => (
            <MenuItem
              key={c.id}
              icon={<X size={14} />}
              onClick={() => a.removeContact(c.id)}
            >
              {c.value || t.emptyContact(CONTACT_META[c.kind].label[lang])}
            </MenuItem>
          ))}
          {empty.length > 0 && <div className='u-menu-hint'>{t.emptyHint}</div>}
        </div>
      </Popover>
    </div>
  )
}

/** 照片压缩到 600px 以内的 JPEG data URL，避免撑大本地数据库 */
async function downscale(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas
      .getContext('2d')
      ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.86)
  } finally {
    bitmap.close()
  }
}

export const sectionLabel = (s: Section, lang: Locale) =>
  s.title.trim() || KIND_META[s.kind][lang]
