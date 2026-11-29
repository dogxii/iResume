import { useSyncExternalStore } from 'react'
import type { Locale } from '../model/types'

/** 批注规则的开关与阈值；全局生效，存在本机 */
export interface LintSettings {
  /** 关掉的规则 */
  off: string[]
  /** 要点最长：中文按字计、英文按字符计 */
  long: Record<Locale, number>
  /** 每段经历超过这么多条要点就提醒 */
  maxBullets: number
  /** 目标页数：超过才算「超出」 */
  pages: 1 | 2
}

export const RULES = [
  'quantify',
  'weak-verb',
  'long',
  'too-many',
  'first-person',
  'no-date',
  'bad-date',
  'order',
  'punctuation',
  'summary-long',
  'contact',
  'photo',
] as const

export const RECOMMENDED: LintSettings = {
  off: [],
  long: { zh: 70, en: 120 },
  maxBullets: 6,
  pages: 1,
}

const KEY = 'iresume-lint'
const listeners = new Set<() => void>()
let current = read()

function read(): LintSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved && typeof saved === 'object')
      return {
        ...RECOMMENDED,
        ...saved,
        long: { ...RECOMMENDED.long, ...saved.long },
      }
  } catch {
    /* 隐私模式或数据损坏：用推荐设置 */
  }
  return RECOMMENDED
}

export function setLintSettings(next: LintSettings) {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* 存不下也照常生效 */
  }
  for (const fn of listeners) fn()
}

export const isRecommended = (s: LintSettings) =>
  JSON.stringify(s) === JSON.stringify(RECOMMENDED)

export function useLintSettings(): LintSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => current
  )
}
