import { useSyncExternalStore } from 'react'

interface Toast {
  id: number
  text: string
  action?: {
    label: string
    run(): void
    /** 已经过时（例如之后又改了内容）：不再显示，也不再执行 */
    stale?(): boolean
  }
}
let toasts: Toast[] = []
let seq = 0
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}

export function toast(text: string, action?: Toast['action'], ms = 3200) {
  const id = ++seq
  toasts = [...toasts.slice(-2), { id, text, action }]
  emit()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }, ms)
}

/** 收起已经过时的提示（内容变化后调用） */
export function pruneToasts() {
  const next = toasts.filter((t) => !t.action?.stale?.())
  if (next.length === toasts.length) return
  toasts = next
  emit()
}

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => toasts
  )
  return (
    <div className='u-toasts' aria-live='polite'>
      {list.map((t) => (
        <div key={t.id} className='u-toast'>
          <span>{t.text}</span>
          {t.action && (
            <button
              type='button'
              onClick={() => {
                if (!t.action?.stale?.()) t.action?.run()
                toasts = toasts.filter((x) => x.id !== t.id)
                emit()
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
