'use client'
import { useEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, Check, ChevronDown, X } from 'lucide-react'
import { cn } from './ui'

export const useMounted = () => { const [m, setM] = useState(false); useEffect(() => setM(true), []); return m }
export const inputCls = (err?: boolean) => cn('h-9 w-full rounded-lg border bg-surface px-3 text-[13px] text-ink placeholder:text-faint transition-colors hover:border-line2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15', err ? 'border-err focus:border-err focus:ring-err/15' : 'border-line')
export const areaCls = (err?: boolean, mono?: boolean) => cn('w-full resize-y rounded-lg border bg-surface px-3 py-2 text-[13px] leading-relaxed text-ink placeholder:text-faint transition-colors hover:border-line2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15', mono && 'font-mono text-[12.5px]', err ? 'border-err focus:border-err focus:ring-err/15' : 'border-line')

export function Field({ label, htmlFor, error, hint, required, children, className, right }: { label: string; htmlFor?: string; error?: string; hint?: ReactNode; required?: boolean; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-2"><label htmlFor={htmlFor} className="text-[12.5px] font-medium text-ink">{label}{required && <span className="ml-0.5 text-err" aria-hidden>*</span>}</label>{right}</div>
      {children}
      {error ? <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12px] text-err"><AlertCircle size={12} />{error}</p> : hint ? <p className="mt-1.5 text-[12px] text-muted">{hint}</p> : null}
    </div>
  )
}
export function Select({ id, value, onChange, options, error, className }: { id?: string; value: string; onChange: (v: string) => void; options: readonly string[]; error?: boolean; className?: string }) {
  return <div className={cn('relative', className)}><select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls(error), 'cursor-pointer appearance-none pr-8')}>{options.map((o) => <option key={o}>{o}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-faint" /></div>
}
export function NumberField({ id, value, onChange, suffix, min, max, step = 1, error, className }: { id?: string; value: number; onChange: (n: number) => void; suffix?: string; min?: number; max?: number; step?: number; error?: boolean; className?: string }) {
  return <div className={cn('relative', className)}><input id={id} type="number" inputMode="numeric" value={Number.isNaN(value) ? '' : value} min={min} max={max} step={step} aria-invalid={error} onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))} className={cn(inputCls(error), 'num', suffix && 'pr-12')} />{suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-faint">{suffix}</span>}</div>
}
export function Toggle({ on, onChange, label, id }: { on: boolean; onChange: (b: boolean) => void; label: string; id?: string }) {
  return <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200', on ? 'bg-brand' : 'bg-line2')}><span className={cn('absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform duration-200', on && 'translate-x-4')} /></button>
}
export function Checkbox({ checked, onChange, label, indeterminate }: { checked: boolean; onChange: () => void; label: string; indeterminate?: boolean }) {
  return <button type="button" role="checkbox" aria-checked={indeterminate ? 'mixed' : checked} aria-label={label} onClick={(e) => { e.stopPropagation(); onChange() }} className={cn('flex size-4 shrink-0 items-center justify-center rounded border transition-colors', checked || indeterminate ? 'border-brand bg-brand text-white' : 'border-line2 bg-surface hover:border-faint')}>{indeterminate ? <span className="h-0.5 w-2 rounded bg-white" /> : checked ? <Check size={11} strokeWidth={3} /> : null}</button>
}

export function Modal({ open, onClose, title, description, children, footer, width = 460, bare }: { open: boolean; onClose: () => void; title: string; description?: string; children?: ReactNode; footer?: ReactNode; width?: number; bare?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const mounted = useMounted()
  // Keep the latest handler in a ref so a parent re-render never re-runs the focus effect (it would steal focus from inputs).
  const closeRef = useRef(onClose); closeRef.current = onClose
  useEffect(() => {
    if (!open || !mounted) return
    const prev = document.activeElement as HTMLElement | null
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab' && ref.current) { const f = [...ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled')); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
    }
    addEventListener('keydown', key); ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus() ?? ref.current?.focus()
    return () => { removeEventListener('keydown', key); prev?.focus() }
  }, [open, mounted])
  if (!open || !mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal aria-label={title} className="pop relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface outline-none" style={{ maxWidth: width, boxShadow: 'var(--pop-shadow)' }}>
        {!bare && <div className="flex items-start justify-between gap-4 px-5 pb-0 pt-5"><div><h2 className="text-[16px] font-semibold tracking-[-0.01em]">{title}</h2>{description && <p className="mt-1 text-[13px] text-muted">{description}</p>}</div><button aria-label="Close" onClick={onClose} className="-mr-1.5 -mt-1 rounded-md p-1.5 text-muted hover:bg-hover"><X size={16} /></button></div>}
        <div className={cn('min-h-0 flex-1 overflow-y-auto', !bare && 'px-5 py-4 text-[13px] text-ink2')}>{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-sunken/50 px-5 py-3">{footer}</div>}
      </div>
    </div>, document.body)
}
export function Drawer({ open, onClose, title, subtitle, children, footer, width = 560 }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: number }) {
  const ref = useRef<HTMLElement>(null)
  const mounted = useMounted()
  const closeRef = useRef(onClose); closeRef.current = onClose
  useEffect(() => { if (!open || !mounted) return; const prev = document.activeElement as HTMLElement | null; const k = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current(); addEventListener('keydown', k); ref.current?.focus(); return () => { removeEventListener('keydown', k); prev?.focus() } }, [open, mounted])
  if (!open || !mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-modal aria-label="Details" className="absolute right-0 top-0 flex h-full w-full flex-col border-l border-line bg-bg outline-none" style={{ maxWidth: width, boxShadow: 'var(--pop-shadow)', animation: 'rise .22s cubic-bezier(.2,.7,.2,1) both' }}>
        <header className="flex items-start justify-between gap-3 border-b border-line bg-surface px-5 py-4"><div className="min-w-0"><h2 className="truncate text-[16px] font-semibold tracking-[-0.01em]">{title}</h2>{subtitle && <div className="mt-1 text-[12.5px] text-muted">{subtitle}</div>}</div><button aria-label="Close" onClick={onClose} className="rounded-md p-1.5 text-muted hover:bg-hover"><X size={16} /></button></header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <footer className="flex items-center gap-2 border-t border-line bg-surface px-5 py-3">{footer}</footer>}
      </aside>
    </div>, document.body)
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean; mono?: boolean }) {
  const { error, mono, className, ...r } = p
  return <textarea {...r} aria-invalid={error} className={cn(areaCls(error, mono), className)} />
}
