import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

/**
 * 在指定位置打开的菜单（右键、Shift+F10、菜单键）。
 * 打开时聚焦第一项；方向键 / Home / End 移动。选了一项或按 Esc 关闭后，
 * 焦点回到打开前的位置（除非那一项已经把焦点移到别处）；点外面关闭则不抢焦点。
 */
export function ContextMenu({
  at,
  label,
  hint,
  onClose,
  children,
}: {
  at: { x: number; y: number }
  label: string
  hint?: string
  onClose(): void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const opener = useRef(document.activeElement as HTMLElement | null)
  const restore = useRef(false)
  const [pos, setPos] = useState<{
    left: number
    top: number
    origin: string
  } | null>(null)
  const items = () => [
    ...(ref.current?.querySelectorAll<HTMLElement>(
      '[role^=menuitem]:not(:disabled)'
    ) ?? []),
  ]

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const left = Math.max(8, Math.min(at.x, innerWidth - el.offsetWidth - 8))
    const top = Math.max(8, Math.min(at.y, innerHeight - el.offsetHeight - 8))
    const ox = Math.max(0, Math.min(el.offsetWidth, at.x - left))
    const oy = Math.max(0, Math.min(el.offsetHeight, at.y - top))
    setPos({ left, top, origin: `${Math.round(ox)}px ${Math.round(oy)}px` })
    items()[0]?.focus({ preventScroll: true })
  }, [at])

  useEffect(
    () => () => {
      if (!restore.current) return
      requestAnimationFrame(() => {
        const now = document.activeElement
        if ((!now || now === document.body) && opener.current?.isConnected)
          opener.current.focus({ preventScroll: true })
      })
    },
    []
  )

  useEffect(() => {
    const away = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const close = () => onClose()
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('scroll', away, true)
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('scroll', away, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('blur', close)
    }
  }, [onClose])

  const onKeyDown = (e: KeyboardEvent) => {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => {
      e.preventDefault()
      list[(n + list.length) % list.length]?.focus()
    }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(-1)
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault()
      e.stopPropagation()
      restore.current = true
      onClose()
    }
  }

  const style: CSSProperties = pos
    ? ({
        left: pos.left,
        top: pos.top,
        transformOrigin: pos.origin,
        '--pop-x': '0px',
        '--pop-y': '-2px',
      } as CSSProperties)
    : { left: -9999, top: -9999 }

  return createPortal(
    <section
      ref={ref}
      aria-label={label}
      className='u-pop u-ctx'
      style={style}
      onKeyDown={onKeyDown}
      onClickCapture={() => {
        restore.current = true
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
      {hint && <p className='u-menu-hint'>{hint}</p>}
    </section>,
    document.body
  )
}
