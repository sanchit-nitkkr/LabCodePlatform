'use client'
import type { ReactNode } from 'react'
import type { ActivityDay } from '@/services/students/types'
import { cn } from '../ui'

export function Ring({ value, size = 92, stroke = 9, color = 'var(--brand)', children, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v)}%`}>
      <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sunken)" strokeWidth={stroke} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} /></svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}
/** Half-circle gauge from 0 to 100. */
export function Gauge({ value, color = 'var(--ok)', size = 150 }: { value: number; color?: string; size?: number }) {
  const r = size / 2 - 10, c = Math.PI * r, v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative" style={{ width: size, height: size / 2 + 8 }} role="img" aria-label={`${Math.round(v)} out of 100`}>
      <svg width={size} height={size / 2 + 8} viewBox={`0 0 ${size} ${size / 2 + 8}`}>
        <path d={`M 10 ${size / 2} A ${r} ${r} 0 0 1 ${size - 10} ${size / 2}`} fill="none" stroke="var(--sunken)" strokeWidth={10} strokeLinecap="round" />
        <path d={`M 10 ${size / 2} A ${r} ${r} 0 0 1 ${size - 10} ${size / 2}`} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center"><span className="num text-[28px] font-semibold leading-none tracking-[-0.02em]">{Math.round(v)}</span></div>
    </div>
  )
}
export function Tile({ eyebrow, title, right, children, className, tone }: { eyebrow?: string; title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; tone?: 'ai' }) {
  return (
    <section className={cn('relative flex min-w-0 flex-col rounded-card border bg-surface p-5 shadow-[0_1px_2px_rgb(16_24_40/.03)]', tone === 'ai' ? 'border-ai/25 bg-gradient-to-br from-aisoft/70 to-surface' : 'border-line', className)}>
      {(eyebrow || title || right) && <div className="mb-3 flex items-start justify-between gap-3"><div className="min-w-0">{eyebrow && <div className={cn('eyebrow', tone === 'ai' && '!text-ai')}>{eyebrow}</div>}{title && <h3 className="mt-0.5 text-[14px] font-semibold tracking-[-0.01em]">{title}</h3>}</div>{right}</div>}
      {children}
    </section>
  )
}
export const Dlt = ({ v, unit = '', lowerIsBetter, suffix = 'vs class' }: { v: number; unit?: string; lowerIsBetter?: boolean; suffix?: string }) => {
  const d = Math.round(v * 10) / 10, good = lowerIsBetter ? d < 0 : d > 0, bad = lowerIsBetter ? d > 0 : d < 0
  return <span className={cn('num text-[12px] font-medium', good ? 'text-ok' : bad ? 'text-err' : 'text-faint')}>{d > 0 ? '+' : ''}{d}{unit} {suffix}</span>
}

const level = (n: number) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4)
const mix = (l: number, accent: string) => (l === 0 ? 'var(--sunken)' : `color-mix(in oklab, ${accent} ${[0, 28, 48, 68, 92][l]}%, var(--surface))`)
/** GitHub-style contribution grid: one column per week, Monday at the top. */
export function ActivityHeatmap({ grid, accent = 'var(--brand)' }: { grid: ActivityDay[][]; accent?: string }) {
  const days = grid.flat().filter((d) => !d.future), total = days.reduce((s, d) => s + d.n, 0), active = days.filter((d) => d.n > 0).length
  let best = 0, run = 0; for (const d of days) { run = d.n > 0 ? run + 1 : 0; best = Math.max(best, run) }
  const months = grid.map((w, i) => { const m = new Date(w[0].date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' }); const prev = i ? new Date(grid[i - 1][0].date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' }) : ''; return m !== prev ? m : '' })
  const wd = ['Mon', '', 'Wed', '', 'Fri', '', '']
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-2" role="img" aria-label={`${total} submissions on ${active} active days in the last ${grid.length} weeks. Longest streak ${best} days.`}>
          <div className="mt-[18px] flex flex-col gap-[3px] pr-1 text-[10px] leading-[16px] text-faint">{wd.map((d, i) => <span key={i} className="h-[16px]">{d}</span>)}</div>
          <div>
            <div className="mb-1 flex gap-[3px] text-[10px] text-faint">{months.map((m, i) => <span key={i} className="w-[16px] overflow-visible whitespace-nowrap">{m}</span>)}</div>
            <div className="flex gap-[3px]">{grid.map((w, i) => <div key={i} className="flex flex-col gap-[3px]">{w.map((d) => <span key={d.date} title={d.future ? '' : `${d.n} submission${d.n === 1 ? '' : 's'} on ${new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}${d.lab ? ' (lab day)' : ''}`} className={cn('size-[16px] rounded-[4px]', d.future && 'opacity-0', d.lab > 0 && 'ring-1 ring-inset ring-ink/20')} style={{ background: mix(level(d.n), accent) }} />)}</div>)}</div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <span><span className="num font-medium text-ink2">{total}</span> submissions · <span className="num font-medium text-ink2">{active}</span> active days · longest streak <span className="num font-medium text-ink2">{best}</span> day{best === 1 ? '' : 's'}</span>
        <span className="flex items-center gap-1.5">Less{[0, 1, 2, 3, 4].map((l) => <span key={l} className="size-[11px] rounded-[3px]" style={{ background: mix(l, accent) }} />)}More<span className="ml-3 flex items-center gap-1.5"><span className="size-[11px] rounded-[3px] bg-sunken ring-1 ring-inset ring-ink/20" />Lab day</span></span>
      </div>
    </div>
  )
}
export const fmtCountdown = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n: number) => String(n).padStart(2, '0'); return { d, h: p(h), m: p(m), s: p(x) } }
