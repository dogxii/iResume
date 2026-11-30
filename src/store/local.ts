/**
 * 本机的小偏好（界面语言、面板展开状态、规则设置……），不进 IndexedDB、不同步。
 * 隐私模式等 localStorage 不可用时读到 null，写入静默失败、只在本次生效。
 */
export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* 不可用：只在本次生效 */
  }
}

/** 解析失败（数据损坏）时返回 null，由调用方校验形状 */
export function readLocalJSON(key: string): unknown {
  try {
    return JSON.parse(readLocal(key) ?? 'null')
  } catch {
    return null
  }
}
