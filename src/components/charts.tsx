'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { useMounted } from './forms'
import { Skeleton, Tip, cn } from './ui'

/* Shared chart language: quiet grid, mono-feeling ticks, one accent per series, tooltips that read like the rest of the UI. */
export const SERIES = ['var(--brand)', 'var(--c-teal)', 'var(--warn)', 'var(--ai)', 'var(--c-slate)'] as const
const tick = { fontSize: 11, fill: 'var(--muted)' } as const
const grid = <CartesianGrid stroke="var(--line)" vertical={false} />

export function ChartTip({ active, payload, label, unit = '', fmt, title }: { active?: boolean; payload?: readonly { name?: string; value?: number | string; color?: string; payload?: Record<string, unknown> }[]; label?: string | number; unit?: string; fmt?: (v: number | string, name: string) => string; title?: (label: string | number | undefined, p: Record<string, unknown> | undefined) => ReactNode }) {
  if (!active || !payload?.length) return null
  return (
    <div className="pop min-w-[150px] rounded-lg border border-line bg-surface px-3 py-2 text-[12px]" style={{ boxShadow: 'var(--pop-shadow)' }}>
      <div className="mb-1.5 font-medium text-ink">{title ? title(label, payload[0].payload) : label}</div>
      <ul className="space-y-1">{payload.map((p, i) => <li key={i} className="flex items-center gap-2 text-muted"><span className="size-2 shrink-0 rounded-[3px]" style={{ background: p.color }} /><span className="min-w-0 flex-1 truncate">{p.name}</span><span className="num font-medium text-ink">{fmt ? fmt(p.value as number, String(p.name)) : `${p.value}${unit}`}</span></li>)}</ul>
    </div>
  )
}

export function Legend({ items, className }: { items: { label: string; color: string; dashed?: boolean }[]; className?: string }) {
  return <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted', className)} aria-label="Legend">{items.map((i) => <li key={i.label} className="flex items-center gap-1.5"><span className="h-0.5 w-3.5 rounded-full" style={{ background: i.dashed ? 'transparent' : i.color, borderTop: i.dashed ? `2px dashed ${i.color}` : undefined }} />{i.label}</li>)}</ul>
}

/** A titled chart panel. The plot area renders after mount so the server HTML stays small and sizing is exact. */
export function ChartCard({ title, sub, legend, right, height = 260, children, className, note }: { title: string; sub?: string; legend?: { label: string; color: string; dashed?: boolean }[]; right?: ReactNode; height?: number; children: ReactNode; className?: string; note?: ReactNode }) {
  const mounted = useMounted()
  return (
    <section className={cn('min-w-0 rounded-card border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(16_24_40/.03)]', className)} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0"><h3 className="text-[14px] font-semibold tracking-[-0.01em]">{title}</h3>{sub && <p className="mt-0.5 text-[12.5px] text-muted">{sub}</p>}</div>
        {right}
      </div>
      {legend && <Legend items={legend} className="mb-3" />}
      <div style={{ height }}>{mounted ? children : <Skeleton className="h-full w-full" />}</div>
      {note && <div className="mt-3 text-[12px] leading-relaxed text-muted">{note}</div>}
    </section>
  )
}

type LineSpec = { key: string; label: string; color?: string; dashed?: boolean; width?: number }
export function Lines({ data, xKey = 'x', lines, unit = '', domain, refX, fmt, height = '100%', reversed, gaps }: { data: Record<string, unknown>[]; xKey?: string; lines: LineSpec[]; unit?: string; domain?: [number | 'auto', number | 'auto']; refX?: string; fmt?: (v: number | string, name: string) => string; height?: number | `${number}%`; reversed?: boolean; gaps?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        {grid}
        <XAxis dataKey={xKey} tick={tick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} interval="preserveStartEnd" />
        <YAxis tick={tick} axisLine={false} tickLine={false} width={44} domain={domain} reversed={reversed} allowDecimals={false} tickCount={Array.isArray(domain) && typeof domain[0] === 'number' && typeof domain[1] === 'number' ? Math.min(6, Math.max(2, Math.round((domain[1] - domain[0]) / 10) + 1)) : undefined} tickFormatter={(v) => `${v}${unit}`} />
        <Tooltip content={<ChartTip unit={unit} fmt={fmt} />} cursor={{ stroke: 'var(--line-2)' }} />
        {refX && <ReferenceLine x={refX} stroke="var(--brand)" strokeDasharray="3 3" />}
        {lines.map((l, i) => <Line key={l.key} dataKey={l.key} name={l.label} type="monotone" stroke={l.color ?? SERIES[i % SERIES.length]} strokeWidth={l.width ?? 2} strokeDasharray={l.dashed ? '4 4' : undefined} dot={{ r: 3, strokeWidth: 0, fill: l.color ?? SERIES[i % SERIES.length] }} activeDot={{ r: 5 }} connectNulls={!gaps} isAnimationActive={false} />)}
      </LineChart>
    </ResponsiveContainer>
  )
}

type BarSpec = { key: string; label: string; color?: string }
export function Bars({ data, xKey = 'x', bars, stacked, unit = '', domain, fmt, height = '100%', radius = 3, tipTitle }: { data: Record<string, unknown>[]; xKey?: string; bars: BarSpec[]; stacked?: boolean; unit?: string; domain?: [number | 'auto', number | 'auto']; fmt?: (v: number | string, name: string) => string; height?: number | `${number}%`; radius?: number; tipTitle?: (l: string | number | undefined, p: Record<string, unknown> | undefined) => ReactNode }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }} barCategoryGap={stacked ? '28%' : '22%'}>
        {grid}
        <XAxis dataKey={xKey} tick={tick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} interval={0} />
        <YAxis tick={tick} axisLine={false} tickLine={false} width={44} domain={domain} allowDecimals={false} tickFormatter={(v) => `${v}${unit}`} />
        <Tooltip content={<ChartTip unit={unit} fmt={fmt} title={tipTitle} />} cursor={{ fill: 'var(--hover)' }} />
        {bars.map((b, i) => <Bar key={b.key} dataKey={b.key} name={b.label} stackId={stacked ? 's' : undefined} fill={b.color ?? SERIES[i % SERIES.length]} radius={stacked ? (i === bars.length - 1 ? [radius, radius, 0, 0] : 0) : [radius, radius, 0, 0]} isAnimationActive={false} />)}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function Scatterplot({ data, xLabel, yLabel, xUnit = '', yUnit = '', height = '100%' }: { data: { x: number; y: number; name: string; extra?: string }[]; xLabel: string; yLabel: string; xUnit?: string; yUnit?: string; height?: number | `${number}%` }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 16, bottom: 22, left: -4 }}>
        {grid}
        <CartesianGrid stroke="var(--line)" horizontal={false} />
        <XAxis type="number" dataKey="x" name={xLabel} tick={tick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} unit={xUnit} label={{ value: xLabel, position: 'insideBottom', offset: -12, fontSize: 11.5, fill: 'var(--muted)' }} />
        <YAxis type="number" dataKey="y" name={yLabel} tick={tick} axisLine={false} tickLine={false} width={44} unit={yUnit} domain={[0, 100]} label={{ value: yLabel, angle: -90, position: 'insideLeft', offset: 18, fontSize: 11.5, fill: 'var(--muted)' }} />
        <ZAxis range={[46, 46]} />
        <Tooltip cursor={{ strokeDasharray: '3 3', stroke: 'var(--line-2)' }} content={({ active, payload }) => { const p = payload?.[0]?.payload as { x: number; y: number; name: string; extra?: string } | undefined; return active && p ? <ChartTip active payload={[{ name: yLabel, value: `${p.y}${yUnit}`, color: 'var(--ai)' }, { name: xLabel, value: `${p.x}${xUnit}`, color: 'var(--c-slate)' }]} label={p.name} /> : null }} />
        <Scatter data={data} fill="var(--ai)" fillOpacity={0.55} stroke="var(--ai)" isAnimationActive={false} />
      </ScatterChart>
    </ResponsiveContainer>
  )
}

/** Horizontal bars with an optional marker (for example the class average). Plain DOM so labels stay readable. */
export function HBars({ rows, unit = '%', max = 100, className, labelWidth = 170 }: { rows: { label: string; sub?: string; value: number; marker?: number; color?: string; tip?: string; badge?: ReactNode }[]; unit?: string; max?: number; className?: string; labelWidth?: number }) {
  return (
    <ul className={cn('space-y-2.5', className)}>
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-3 text-[12.5px]">
          <div className="shrink-0" style={{ width: labelWidth }}><div className="truncate font-medium text-ink2" title={r.label}>{r.label}</div>{r.sub && <div className="truncate text-[11px] text-faint">{r.sub}</div>}</div>
          <Tip text={r.tip ?? `${r.label}: ${r.value}${unit}${r.marker !== undefined ? ` (class ${r.marker}${unit})` : ''}`} className="min-w-0 flex-1">
            <div className="relative h-5 w-full min-w-[120px] flex-1 overflow-hidden rounded bg-sunken">
              <div className="h-full rounded transition-[width] duration-500" style={{ width: `${Math.min(100, (r.value / max) * 100)}%`, background: r.color ?? 'var(--brand)', opacity: 0.85 }} />
              {r.marker !== undefined && <span className="absolute top-0 h-full w-0.5 bg-ink/70" style={{ left: `${Math.min(100, (r.marker / max) * 100)}%` }} aria-hidden />}
            </div>
          </Tip>
          <span className="num w-12 shrink-0 text-right font-medium">{r.value}{unit}</span>{r.badge}
        </li>))}
    </ul>
  )
}

/** Activity heatmap. `value` is 0-100 (null = no data). Colour is a mix of the accent over the surface so it works in both themes. */
export function Heatmap({ rows, cols, cell, accent = 'var(--ok)', rowWidth = 150, cellW = 54, cellH = 30 }: { rows: string[]; cols: string[]; cell: (r: string, c: string) => { v: number | null; label?: string; tip: string }; accent?: string; rowWidth?: number; cellW?: number; cellH?: number }) {
  return (
    <div className="overflow-x-auto" role="table" aria-label="Heatmap">
      <div className="inline-block min-w-full">
        <div className="flex" role="row"><div style={{ width: rowWidth }} className="shrink-0" />{cols.map((c) => <div key={c} role="columnheader" className="num shrink-0 pb-1.5 text-center text-[11px] text-muted" style={{ width: cellW }}>{c}</div>)}</div>
        {rows.map((r) => (
          <div key={r} className="flex items-center" role="row">
            <div role="rowheader" className="shrink-0 truncate pr-3 text-[12.5px] text-ink2" style={{ width: rowWidth }} title={r}>{r}</div>
            {cols.map((c) => { const x = cell(r, c); return (
              <div key={c} role="cell" className="shrink-0 p-[2px]" style={{ width: cellW, height: cellH + 4 }}>
                <Tip text={x.tip}><span className={cn('num flex items-center justify-center rounded-[5px] text-[11px] font-medium', x.v === null ? 'border border-dashed border-line text-faint' : 'text-ink')} style={{ width: cellW - 4, height: cellH, background: x.v === null ? 'transparent' : `color-mix(in oklab, ${accent} ${Math.round(8 + (x.v / 100) * 62)}%, var(--surface))` }} tabIndex={0} aria-label={x.tip}>{x.v === null ? '·' : x.label ?? Math.round(x.v)}</span></Tip>
              </div>) })}
          </div>))}
      </div>
    </div>
  )
}
export function HeatLegend({ accent = 'var(--ok)', lo = 'Lower', hi = 'Higher' }: { accent?: string; lo?: string; hi?: string }) {
  return <div className="flex items-center gap-2 text-[11.5px] text-muted"><span>{lo}</span><span className="h-2 w-24 rounded-full" style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${accent} 8%, var(--surface)), color-mix(in oklab, ${accent} 70%, var(--surface)))` }} /><span>{hi}</span><span className="ml-2 flex items-center gap-1"><span className="size-3 rounded-[3px] border border-dashed border-line" />No data</span></div>
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect() }, [])
  return [ref, w] as const
}
export type Box = { n: number; min: number; max: number; q1: number; q2: number; q3: number; lo: number; hi: number; out: number[]; mean: number }
/** Box-and-whisker plot (box = quartiles, line = median, whiskers = 1.5 x IQR, dots = outliers). */
export function BoxPlot({ groups, unit = ' min', height = 280 }: { groups: { label: string; box: Box | null; color?: string }[]; unit?: string; height?: number }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const M = { t: 12, r: 12, b: 28, l: 44 }
  const top = Math.max(10, ...groups.map((g) => g.box ? Math.max(g.box.hi, ...g.box.out) : 0))
  const max = Math.ceil(top / (top <= 30 ? 5 : 10)) * (top <= 30 ? 5 : 10) || 10
  const iw = Math.max(0, w - M.l - M.r), ih = height - M.t - M.b
  const y = (v: number) => M.t + ih - (v / max) * ih
  const step = iw / Math.max(1, groups.length), bw = Math.min(46, step * 0.5)
  const stepV = max <= 30 ? 5 : 10, ticks = Array.from({ length: Math.floor(max / stepV) + 1 }, (_, i) => i * stepV)
  const h = hover !== null ? groups[hover] : null
  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label="Box plot of solving time">
          {ticks.map((t) => <g key={t}><line x1={M.l} x2={w - M.r} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={M.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">{t}</text></g>)}
          {groups.map((g, i) => {
            const cx = M.l + step * i + step / 2, b = g.box, col = g.color ?? SERIES[i % SERIES.length]
            return (
              <g key={g.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={b ? `${g.label}: median ${b.q2.toFixed(1)}${unit}, quartiles ${b.q1.toFixed(1)} to ${b.q3.toFixed(1)}` : `${g.label}: no data`}>
                <rect x={cx - step / 2} y={M.t} width={step} height={ih} fill="transparent" />
                {b && <>
                  <line x1={cx} x2={cx} y1={y(b.hi)} y2={y(b.lo)} stroke={col} strokeWidth={1.5} />
                  <line x1={cx - bw / 4} x2={cx + bw / 4} y1={y(b.hi)} y2={y(b.hi)} stroke={col} strokeWidth={1.5} />
                  <line x1={cx - bw / 4} x2={cx + bw / 4} y1={y(b.lo)} y2={y(b.lo)} stroke={col} strokeWidth={1.5} />
                  <rect x={cx - bw / 2} y={y(b.q3)} width={bw} height={Math.max(1, y(b.q1) - y(b.q3))} rx={4} fill={col} fillOpacity={hover === i ? 0.32 : 0.2} stroke={col} strokeWidth={1.5} />
                  <line x1={cx - bw / 2} x2={cx + bw / 2} y1={y(b.q2)} y2={y(b.q2)} stroke={col} strokeWidth={2.5} />
                  {b.out.slice(0, 30).map((o, k) => <circle key={k} cx={cx} cy={y(o)} r={2.5} fill="none" stroke={col} strokeWidth={1.2} />)}
                </>}
                <text x={cx} y={height - 8} textAnchor="middle" fontSize={11.5} fill="var(--muted)">{g.label}</text>
              </g>)
          })}
        </svg>)}
      {h?.box && (
        <div className="pop pointer-events-none absolute z-10 min-w-[160px] rounded-lg border border-line bg-surface px-3 py-2 text-[12px]" style={{ boxShadow: 'var(--pop-shadow)', left: Math.min(Math.max(8, M.l + step * (hover ?? 0) + step / 2 - 80), Math.max(8, w - 176)), top: 6 }}>
          <div className="mb-1 font-medium">{h.label} <span className="font-normal text-faint">· {h.box.n} solved</span></div>
          {([['Median', h.box.q2], ['Quartiles', null], ['Whiskers', null], ['Mean', h.box.mean]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-4 text-muted"><span>{k}</span><span className="num font-medium text-ink">{v !== null ? `${v.toFixed(1)}${unit}` : k === 'Quartiles' ? `${h.box!.q1.toFixed(1)} – ${h.box!.q3.toFixed(1)}` : `${h.box!.lo.toFixed(1)} – ${h.box!.hi.toFixed(1)}`}</span></div>)}
          {h.box.out.length > 0 && <div className="mt-1 text-faint">{h.box.out.length} outlier{h.box.out.length > 1 ? 's' : ''}</div>}
        </div>)}
    </div>
  )
}

export function Move({ d, className }: { d: number | null; className?: string }) {
  if (d === null) return <span className={cn('text-[11.5px] text-faint', className)} title="No previous assessment to compare">new</span>
  if (d === 0) return <span className={cn('inline-flex items-center text-faint', className)} title="Unchanged"><Minus size={13} /></span>
  const up = d > 0
  return <span className={cn('num inline-flex items-center gap-0.5 text-[12px] font-medium', up ? 'text-ok' : 'text-err', className)} title={`${up ? 'Up' : 'Down'} ${Math.abs(d)} place${Math.abs(d) > 1 ? 's' : ''} since the previous assessment`}>{up ? <ArrowUpRight size={13} strokeWidth={2.5} /> : <ArrowDownRight size={13} strokeWidth={2.5} />}{Math.abs(d)}</span>
}
export function StatCard({ label, value, unit, sub, tone, className }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: 'ok' | 'warn' | 'err' | 'ai'; className?: string }) {
  return (
    <div className={cn('rounded-card border border-line bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgb(16_24_40/.03)]', className)}>
      <div className="text-[12px] text-muted">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1.5"><span className={cn('num text-[24px] font-semibold leading-none tracking-[-0.02em]', tone === 'ok' && 'text-ok', tone === 'warn' && 'text-warn', tone === 'err' && 'text-err', tone === 'ai' && 'text-ai')}>{value}</span>{unit && <span className="num text-[12px] text-muted">{unit}</span>}</div>
      {sub && <div className="mt-1.5 text-[12px] text-muted">{sub}</div>}
    </div>
  )
}

/** Non-chart panel that matches ChartCard's chrome. */
export function Panel({ title, sub, right, children, className }: { title: string; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return <section aria-label={title} className={cn('min-w-0 rounded-card border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(16_24_40/.03)]', className)}><div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="text-[14px] font-semibold tracking-[-0.01em]">{title}</h3>{sub && <p className="mt-0.5 text-[12.5px] text-muted">{sub}</p>}</div>{right}</div>{children}</section>
}
