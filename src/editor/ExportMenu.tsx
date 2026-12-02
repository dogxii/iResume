import {
  Braces,
  ClipboardCopy,
  FileJson,
  FileText,
  Printer,
} from 'lucide-react'
import { toJsonResume } from '../export/jsonresume'
import { toMarkdown, toPlainText } from '../export/markdown'
import { defineMessages, useT } from '../i18n'
import { toBundle } from '../migrate'
import type { ResumeDoc } from '../model/types'
import { MenuItem } from '../ui/controls'
import { toast } from '../ui/toast'
import { hotkey } from './Help'
import { download, safeFilename } from './print'

const M = defineMessages(
  {
    pdfHint: '在打印对话框中选择「存储为 PDF」，文字可选中、可被 ATS 解析',
    jsonTitle: 'iResume 文件（JSON）',
    jsonHint: '完整备份内容与主题，可在任何设备导入',
    copyTitle: '复制纯文本',
    copyHint: '粘贴到网申系统的「简历正文」文本框',
    copied: '纯文本已复制，可直接粘贴到网申表单',
    mdHint: '保留粗体与链接，适合邮件正文或个人主页',
    jsonResumeHint: '通用开放格式，可在其他简历工具中使用',
  },
  {
    pdfHint:
      'Choose “Save as PDF” in the print dialog — text stays selectable and ATS-readable',
    jsonTitle: 'iResume file (JSON)',
    jsonHint: 'Full backup of content and theme, importable on any device',
    copyTitle: 'Copy plain text',
    copyHint: 'Paste into the resume text box of online applications',
    copied: 'Plain text copied — ready to paste into application forms',
    mdHint: 'Keeps bold and links — good for emails or a personal site',
    jsonResumeHint: 'Open standard format, usable in other resume tools',
  }
)

/** 导出菜单：PDF 交给编辑器（要按当前分页打印），其余格式直接下载或复制 */
export function ExportMenu({
  doc,
  onPdf,
  onDone,
}: {
  doc: ResumeDoc
  onPdf(): void
  onDone(): void
}) {
  const t = useT(M)
  const name = safeFilename(doc.name)
  const save = (file: string, text: string, type?: string) => {
    onDone()
    download(file, text, type)
  }
  const copyText = async () => {
    onDone()
    try {
      await navigator.clipboard.writeText(toPlainText(doc))
      toast(t.copied)
    } catch {
      download(`${name}.txt`, toPlainText(doc), 'text/plain')
    }
  }
  return (
    <div className='u-menu is-wide' role='menu'>
      <MenuItem icon={<Printer size={16} />} hint={hotkey('P')} onClick={onPdf}>
        <b>PDF</b>
        <small>{t.pdfHint}</small>
      </MenuItem>
      <MenuItem
        icon={<FileJson size={16} />}
        onClick={() =>
          save(`${name}.iresume.json`, JSON.stringify(toBundle([doc]), null, 2))
        }
      >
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
        onClick={() => save(`${name}.md`, toMarkdown(doc), 'text/markdown')}
      >
        <b>Markdown</b>
        <small>{t.mdHint}</small>
      </MenuItem>
      <MenuItem
        icon={<Braces size={16} />}
        onClick={() =>
          save(
            `${name}.resume.json`,
            JSON.stringify(toJsonResume(doc), null, 2)
          )
        }
      >
        <b>JSON Resume</b>
        <small>{t.jsonResumeHint}</small>
      </MenuItem>
    </div>
  )
}
