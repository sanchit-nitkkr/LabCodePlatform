'use client'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Check, ChevronDown } from 'lucide-react'
const initials = (n: string) => n.split(' ').map((w) => w[0]).join('').slice(0, 2)

export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

/* ── Surfaces ─────────────────────────────────────────── */
export function Card({ children, className, pad = 'p-5', ...r }: { children: ReactNode; className?: string; pad?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...r} className={cn('rounded-card border border-line bg-surface shadow-[0_1px_2px_rgb(16_24_40/.03)]', pad, className)}>{children}</div>
}
/** Mono eyebrow + title pairing used for every card header. */
export function SectionHead({ eyebrow, title, right, className }: { eyebrow?: string; title: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">{eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}<h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2></div>
      {right}
    </div>
  )
}

/* ── Actions ──────────────────────────────────────────── */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { v?: 'primary' | 'outline' | 'ghost'; size?: 'sm' | 'md'; icon?: ReactNode; kbd?: string }
export function Button({ v = 'outline', size = 'md', icon, kbd, className, children, ...r }: BtnProps) {
  const tone = {
    primary: 'border-transparent bg-brand text-white hover:brightness-110 active:brightness-95 shadow-[inset_0_1px_0_rgb(255_255_255/.15)]',
    outline: 'border-line bg-surface text-ink hover:bg-hover hover:border-line2',
    ghost: 'border-transparent text-muted hover:bg-hover hover:text-ink',
  }[v]
  return (
    <button {...r} className={cn('inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-medium transition-[background,border-color,filter,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45', size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[13px]', tone, className)}>
      {icon}{children}{kbd && <kbd className="ml-1 rounded bg-white/20 px-1 font-mono text-[10px]">{kbd}</kbd>}
    </button>
  )
}
export function IconButton({ label, children, className, ...r }: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...r} aria-label={label} title={label} className={cn('relative inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink', className)}>{children}</button>
}
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-line bg-sunken px-1 font-mono text-[10px] text-muted">{children}</kbd>

/* ── Status & labels ──────────────────────────────────── */
const tones = { neutral: 'bg-sunken text-muted', brand: 'bg-brandsoft text-brandink', ok: 'bg-oksoft text-ok', warn: 'bg-warnsoft text-warn', err: 'bg-errsoft text-err', ai: 'bg-aisoft text-ai' } as const
export type Tone = keyof typeof tones
export function Badge({ children, tone = 'neutral', mono, className }: { children: ReactNode; tone?: Tone; mono?: boolean; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-[1px] text-[11px] font-medium leading-[18px]', mono && 'font-mono text-[10.5px]', tones[tone], className)}>{children}</span>
}
export const LiveDot = ({ className }: { className?: string }) => <span className={cn('live-dot inline-block size-1.5 rounded-full bg-ok', className)} />
export const diffTone = (d: string): Tone => (d === 'Easy' ? 'ok' : d === 'Medium' ? 'warn' : 'err')
export function Delta({ v, suffix = '', invert }: { v: number; suffix?: string; invert?: boolean }) {
  const good = invert ? v < 0 : v > 0
  const I = v >= 0 ? ArrowUpRight : ArrowDownRight
  return <span className={cn('num inline-flex items-center gap-0.5 rounded-md px-1 py-[1px] text-[11.5px] font-medium', v === 0 ? 'bg-sunken text-muted' : good ? 'bg-oksoft text-ok' : 'bg-errsoft text-err')}><I size={12} strokeWidth={2.25} />{Math.abs(v)}{suffix}</span>
}
export function Avatar({ name, color = '#6366f1', size = 28 }: { name: string; color?: string; size?: number }) {
  return <span className="inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white" style={{ width: size, height: size, background: color, fontSize: size * 0.38 }} aria-hidden>{initials(name)}</span>
}
export function ProgressBar({ value, tone = 'brand', h = 4, className }: { value: number; tone?: 'brand' | 'ok' | 'warn' | 'err' | 'ai'; h?: number; className?: string }) {
  return <div className={cn('w-full overflow-hidden rounded-full bg-sunken', className)} style={{ height: h }} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, value)}%`, background: `var(--${tone})` }} /></div>
}

/* ── Sparkline (SVG, no chart lib; stretches to container width) ── */
export function Sparkline({ data, color = 'var(--brand)', height = 28, dot = true }: { data: number[]; color?: string; height?: number; dot?: boolean }) {
  const id = useId().replace(/:/g, '')
  const w = 100, h = height, min = Math.min(...data), r = Math.max(...data) - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 4 - ((v - min) / r) * (h - 10)] as const)
  const line = pts.reduce((p, [x, y], i) => (i ? `${p} C${(pts[i - 1][0] + x) / 2},${pts[i - 1][1]} ${(pts[i - 1][0] + x) / 2},${y} ${x},${y}` : `M${x},${y}`), '')
  const last = pts[pts.length - 1]
  return (
    <div className="relative w-full" style={{ height }} aria-hidden>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".16" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} /><path d={line} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      </svg>
      {dot && <span className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface" style={{ left: `${last[0]}%`, top: last[1], background: color }} />}
    </div>
  )
}

/* ── Overlays ─────────────────────────────────────────── */
export function Popover({ trigger, children, align = 'left', className }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; className?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); (ref.current?.querySelector('button') as HTMLElement)?.focus() } }
    addEventListener('mousedown', down); addEventListener('keydown', key)
    return () => { removeEventListener('mousedown', down); removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className={cn('pop absolute z-40 mt-1.5 rounded-xl border border-line bg-surface', align === 'right' ? 'right-0' : 'left-0', className)} style={{ boxShadow: 'var(--pop-shadow)' }}>{children(() => setOpen(false))}</div>}
    </div>
  )
}
export type Opt = { value: string; label?: string; hint?: string; icon?: ReactNode }
export function Dropdown({ label, value, options, onChange, icon, align, width = 200 }: { label: string; value: string; options: Opt[]; onChange: (v: string) => void; icon?: ReactNode; align?: 'left' | 'right'; width?: number }) {
  const cur = options.find((o) => o.value === value)
  const nav = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')]
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  return (
    <Popover align={align} className="p-1" trigger={({ open, toggle }) => (
      <button onClick={toggle} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${cur?.label ?? cur?.value}`} className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border bg-surface px-2.5 text-[13px] transition-colors hover:bg-hover', open ? 'border-brand' : 'border-line')}>
        {icon && <span className="text-faint">{icon}</span>}<span className="text-muted">{label}</span><span className="font-medium text-ink">{cur?.label ?? cur?.value}</span><ChevronDown size={13} className={cn('text-faint transition-transform', open && 'rotate-180')} />
      </button>)}>
      {(close) => (
        <div role="listbox" aria-label={label} style={{ width }} onKeyDown={nav} ref={(el) => el?.querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true })}>
          {options.map((o) => (
            <button key={o.value} role="option" aria-selected={o.value === value} onClick={() => { onChange(o.value); close() }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-ink2 hover:bg-hover focus:bg-hover focus:outline-none">
              {o.icon}<span className="min-w-0 flex-1"><span className="block truncate">{o.label ?? o.value}</span>{o.hint && <span className="block text-[11px] text-faint">{o.hint}</span>}</span>{o.value === value && <Check size={14} className="text-brandink" />}
            </button>))}
        </div>)}
    </Popover>
  )
}
export function Segmented<T extends string>({ options, value, onChange, label }: { options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-sunken p-0.5">
      {options.map((o) => <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={cn('rounded-md px-2.5 py-1 text-[12px] font-medium transition-all duration-150', value === o.value ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--line),0_1px_2px_rgb(16_24_40/.06)]' : 'text-muted hover:text-ink')}>{o.label}</button>)}
    </div>
  )
}
export function Tip({ text, children, side = 'top', className }: { text: string; children: ReactNode; side?: 'top' | 'right'; className?: string }) {
  return (
    <span className={cn('group/tip relative inline-flex', className)} tabIndex={0}>{children}
      <span role="tooltip" className={cn('pointer-events-none absolute z-50 w-max max-w-[220px] rounded-md bg-[#0d1117] px-2 py-1 text-[11.5px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity delay-100 duration-150 group-hover/tip:opacity-100 group-focus/tip:opacity-100 dark:border dark:border-line dark:bg-surface dark:text-ink', side === 'top' ? 'bottom-full left-1/2 mb-1.5 -translate-x-1/2' : 'left-full top-1/2 ml-2 -translate-y-1/2')}>{text}</span>
    </span>
  )
}
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton', className)} />
export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center px-6 py-12 text-center"><div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-line bg-sunken text-muted">{icon}</div><div className="text-[14px] font-semibold">{title}</div><p className="mt-1 max-w-sm text-[13px] text-muted">{text}</p>{action && <div className="mt-4">{action}</div>}</div>
}
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rise mx-auto w-full max-w-[1240px] px-4 py-7 sm:px-8', className)}>{children}</div>
}
