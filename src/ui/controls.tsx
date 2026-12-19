import type {
  ButtonHTMLAttributes,
  ComponentProps,
  CSSProperties,
  ReactNode,
} from 'react'

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'soft'
  size?: 'sm' | 'md'
}

export function Button({
  variant = 'ghost',
  size = 'md',
  className,
  ...rest
}: BtnProps) {
  return (
    <button
      type='button'
      className={`u-btn is-${variant} is-${size} ${className ?? ''}`}
      {...rest}
    />
  )
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type='button'
      className={`u-icon-btn ${className ?? ''}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: ReactNode; title?: string }[]
  onChange(value: T): void
  label?: string
}) {
  return (
    <fieldset className='u-seg' aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type='button'
          aria-pressed={o.value === value}
          title={o.title}
          className={o.value === value ? 'is-on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format?(v: number): string
  onChange(v: number): void
}) {
  const pct =
    max > min
      ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
      : 0
  return (
    <label className='u-slider'>
      <span className='u-slider-head'>
        <span>{label}</span>
        <output>{format ? format(value) : value}</output>
      </span>
      <input
        type='range'
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
    </label>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange(v: boolean): void
}) {
  return (
    <label className='u-toggle'>
      <span>{label}</span>
      <input
        type='checkbox'
        role='switch'
        aria-checked={checked}
        checked={checked}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <i aria-hidden />
    </label>
  )
}

export function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className='u-field'>
      <div className='u-field-label'>{label}</div>
      {children}
    </div>
  )
}

export function MenuItem({
  icon,
  children,
  danger,
  hint,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode
  danger?: boolean
  hint?: string
}) {
  return (
    <button
      type='button'
      className={`u-menu-item ${danger ? 'is-danger' : ''}`}
      role='menuitem'
      {...rest}
    >
      {icon}
      <span>{children}</span>
      {hint && <kbd>{hint}</kbd>}
    </button>
  )
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg
      className='u-logo'
      width={size}
      height={size}
      viewBox='0 0 32 32'
      fill='none'
      aria-hidden
    >
      <rect x='4' y='2' width='24' height='28' rx='3' fill='var(--brand)' />
      <rect x='8' y='7' width='10' height='2' rx='1' fill='#fff' />
      <rect
        x='8'
        y='12'
        width='16'
        height='1.5'
        rx='0.75'
        fill='#fff'
        opacity='0.72'
      />
      <rect
        x='8'
        y='16'
        width='16'
        height='1.5'
        rx='0.75'
        fill='#fff'
        opacity='0.72'
      />
      <rect
        x='8'
        y='20'
        width='12'
        height='1.5'
        rx='0.75'
        fill='#fff'
        opacity='0.72'
      />
      <rect
        x='8'
        y='24'
        width='14'
        height='1.5'
        rx='0.75'
        fill='#fff'
        opacity='0.72'
      />
    </svg>
  )
}
