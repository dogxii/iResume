import { useSyncExternalStore } from 'react'
import type { Locale } from '../model/types'
import { readLocalJSON, writeLocal } from '../store/local'

/** 批注规则的开关与阈值；全局生效，存在本机 */
export interface LintSettings {
  /** 关掉的规则 */
  off: Rule[]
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
export type Rule = (typeof RULES)[number]

export const RECOMMENDED: LintSettings = {
  off: [],
  long: { zh: 70, en: 120 },
  maxBullets: 6,
  pages: 1,
}

const KEY = 'iresume-lint'
const listeners = new Set<() => void>()

const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback

/** 读回存着的设置：逐项校验，坏掉或旧版本的字段用推荐值顶上 */
export function parseLintSettings(raw: unknown): LintSettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >
  const long = (s.long && typeof s.long === 'object' ? s.long : {}) as Record<
    string,
    unknown
  >
  return {
    off: Array.isArray(s.off)
      ? RULES.filter((r) => (s.off as unknown[]).includes(r))
      : [],
    long: {
      zh: num(long.zh, RECOMMENDED.long.zh),
      en: num(long.en, RECOMMENDED.long.en),
    },
    maxBullets: num(s.maxBullets, RECOMMENDED.maxBullets),
    pages: s.pages === 2 ? 2 : 1,
  }
}

let current = parseLintSettings(readLocalJSON(KEY))

export function setLintSettings(next: LintSettings) {
  current = next
  writeLocal(KEY, JSON.stringify(next))
  for (const fn of listeners) fn()
}

export const isRecommended = (s: LintSettings) =>
  s.off.length === 0 &&
  s.long.zh === RECOMMENDED.long.zh &&
  s.long.en === RECOMMENDED.long.en &&
  s.maxBullets === RECOMMENDED.maxBullets &&
  s.pages === RECOMMENDED.pages

export function useLintSettings(): LintSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => current
  )
}
