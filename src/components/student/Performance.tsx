'use client'
import { useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { agg, byDifficulty, quantile, short, topicStats, DIFFS, type Agg } from '@/lib/analytics'
import { type LabRecord } from '@/services/students/types'
import { Bars, ChartCard, HBars, HeatLegend, Heatmap, Lines, Panel, SERIES, StatCard } from '../charts'
import { Page, Segmented, cn } from '../ui'
import { useStudent } from './StudentProvider'

const VIEWS = [{ value: 'trends', label: 'Trends' }, { value: 'topics', label: 'Topics' }, { value: 'class', label: 'Class comparison' }] as const
type View = (typeof VIEWS)[number]['value']
type Metric = { key: string; label: string; unit: string; f: (g: Agg) => number; lower?: boolean }
const METRICS: Metric[] = [
  { key: 'score', label: 'Average score', unit: '%', f: (g) => g.score }, { key: 'acc', label: 'Accuracy', unit: '%', f: (g) => g.acceptance }, { key: 'att', label: 'Attendance', unit: '%', f: (g) => g.attendance },
  { key: 'time', label: 'Solving time', unit: ' min', f: (g) => g.solveMin, lower: true }, { key: 'q', label: 'Code quality', unit: '', f: (g) => g.quality },
]

/** One metric: where the class sits (middle 50% band and median) and where you are. Individual classmates are never shown. */
function RangeRow({ m, me, vals }: { m: Metric; me: number; vals: number[] }) {
  const s = vals.slice().sort((a, b) => a - b)
  if (!s.length) return null
  const lo = Math.min(s[0], me), hi = Math.max(s[s.length - 1], me), span = Math.max(1, hi - lo), pos = (v: number) => ((v - lo) / span) * 100
  const q1 = quantile(s, 0.25), q2 = quantile(s, 0.5), q3 = quantile(s, 0.75)
  const better = s.filter((v) => (m.lower ? v > me : v < me)).length, pctl = Math.round((better / s.length) * 100)
  return (
    <li className="grid items-center gap-x-5 gap-y-1 sm:grid-cols-[130px_minmax(0,1fr)_170px]">
      <div className="text-[13px] font-medium">{m.label}</div>
      <div className="relative h-7" role="img" aria-label={`${m.label}: you ${me.toFixed(1)}${m.unit}, class median ${q2.toFixed(1)}${m.unit}`}>
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-sunken" />
        <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-md bg-brand/20" style={{ left: `${pos(q1)}%`, width: `${Math.max(1.5, pos(q3) - pos(q1))}%` }} title={`Middle half of the class: ${q1.toFixed(1)} to ${q3.toFixed(1)}${m.unit}`} />
        <div className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-ink/60" style={{ left: `${pos(q2)}%` }} title={`Class median ${q2.toFixed(1)}${m.unit}`} />
        <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand shadow" style={{ left: `${pos(me)}%` }} title={`You: ${me.toFixed(1)}${m.unit}`} />
      </div>
      <div className="text-[12px] text-muted"><span className="num font-semibold text-ink2">{me.toFixed(m.key === 'time' ? 1 : 0)}{m.unit}</span> · better than <span className="num font-medium text-ink2">{pctl}%</span></div>
    </li>
  )
}

export function Performance() {
  const { me, mine, att, peers, clsSeries, ds, rk, a, c } = useStudent()
  const [view, setView] = useState<View>('trends')
  const first = me.name.split(' ')[0]
  const labs = att.map((r) => ({ r, g: agg([r]), cl: clsSeries.get(r.key) }))
  const line = (f: (g: Agg) => number) => labs.map((x) => ({ x: short(x.r.title), You: f(x.g) || null, 'Class average': x.cl ? f(x.cl) || null : null }))
  const specs = [{ key: 'You', label: first, color: SERIES[0] }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]
  const legend = [{ label: first, color: SERIES[0] }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]
  const dom = (rows: Record<string, unknown>[]): [number, number] => { const v = rows.flatMap((r) => [r.You, r['Class average']]).filter((x): x is number => typeof x === 'number'); return v.length ? [Math.max(0, Math.floor((Math.min(...v) - 8) / 10) * 10), Math.min(100, Math.ceil((Math.max(...v) + 8) / 10) * 10)] : [0, 100] }
  const score = line((g) => g.score), acc = line((g) => g.acceptance), qual = line((g) => g.quality)
  const time = line((g) => g.solveMin)
  const firstAcc = labs.map((x) => ({ x: short(x.r.title), 'First attempt': x.g.firstAttempt || null, 'Any attempt': x.g.acceptance || null }))
  const rankData = rk ? rk.hist.map((r, i) => ({ x: ds.pools.find((p) => p.key === rk.pool)?.assessments[i]?.short ?? `Lab ${i + 1}`, Rank: r })) : []

  const topics = useMemo(() => { const cm = new Map(topicStats(peers).map((t) => [t.topic, t])); return topicStats(mine).map((t) => ({ ...t, cls: cm.get(t.topic)?.solveRate ?? 0, d: t.solveRate - (cm.get(t.topic)?.solveRate ?? 0) })).sort((x, y) => y.d - x.d) }, [mine, peers])
  const topicNames = topics.map((t) => t.topic)
  const cell = useMemo(() => { const m = new Map<string, { s: number; n: number }>(); for (const r of att) for (const p of r.problems) { const k = `${p.topic}|${short(r.title)}`; const x = m.get(k) ?? { s: 0, n: 0 }; x.n++; if (p.solved) x.s++; m.set(k, x) } return m }, [att])
  const dm = byDifficulty(mine), dc = byDifficulty(peers)

  // Per-member aggregates for the pool: used only to place you among the class, never listed.
  const classVals = useMemo(() => { const by = new Map<string, LabRecord[]>(); for (const r of peers) { const l = by.get(r.sid); if (l) l.push(r); else by.set(r.sid, [r]) } return [...by.values()].map((rs) => agg(rs)).filter((g) => g.attended > 0) }, [peers])
  const hist = useMemo(() => { const b = Array.from({ length: 10 }, () => 0); for (const g of classVals) b[Math.min(9, Math.floor(g.score / 10))]++; return b }, [classVals])
  const myBin = Math.min(9, Math.floor(a.score / 10)), maxBin = Math.max(1, ...hist)

  return (
    <Page className="max-w-[1100px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow">My workspace</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">My Performance</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">How you’re progressing lab by lab, topic by topic, and how that compares with your class.</p></div><Segmented label="View" value={view} onChange={setView} options={VIEWS} /></header>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Summary">
        <StatCard label="Average score" value={Math.round(a.score)} unit="%" sub={`class ${Math.round(c.score)}%`} /><StatCard label="Accuracy" value={Math.round(a.acceptance)} unit="%" sub={`class ${Math.round(c.acceptance)}%`} /><StatCard label="Solving time" value={a.solveMin.toFixed(1)} unit="min" sub={`class ${c.solveMin.toFixed(1)} min`} /><StatCard label="Code quality" value={Math.round(a.quality)} unit="/ 100" sub={`class ${Math.round(c.quality)}`} />
      </section>

      {view === 'trends' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Score by lab" sub="Your score against the class average" legend={legend} height={230}><Lines data={score} lines={specs} unit="%" domain={dom(score)} gaps /></ChartCard>
          <ChartCard title="Accuracy by lab" sub="Share of your submissions that were accepted" legend={legend} height={230}><Lines data={acc} lines={specs} unit="%" domain={dom(acc)} gaps /></ChartCard>
          <ChartCard title="First-attempt accuracy" sub="Problems accepted on the first try, against any attempt" legend={[{ label: 'First attempt', color: 'var(--ok)' }, { label: 'Any attempt', color: SERIES[0] }]} height={230}><Lines data={firstAcc} lines={[{ key: 'First attempt', label: 'First attempt', color: 'var(--ok)' }, { key: 'Any attempt', label: 'Any attempt', color: SERIES[0] }]} unit="%" domain={[0, 100]} gaps /></ChartCard>
          <ChartCard title="Average solving time" sub="Minutes per accepted solution. Lower is faster." legend={legend} height={230}><Lines data={time} lines={specs} unit=" min" domain={[0, 'auto']} gaps /></ChartCard>
          <ChartCard title="Code quality" sub="Estimated quality of accepted solutions" legend={legend} height={230}><Lines data={qual} lines={specs} domain={dom(qual)} gaps /></ChartCard>
          <ChartCard title="Rank over time" sub="Class rank after each lab (lower is better)" height={230}>{rankData.length ? <Lines data={rankData} lines={[{ key: 'Rank', label: 'Class rank' }]} reversed domain={[1, rk ? Math.max(rk.of, 2) : 'auto']} fmt={(v) => `#${v}`} /> : <p className="text-[13px] text-muted">Your rank history starts after your first lab.</p>}</ChartCard>
        </div>)}

      {view === 'topics' && (
        <div className="grid gap-4">
          <Panel title="Topic comparison" sub="Share of problems you solved per topic. The dark tick is the class average.">
            <HBars labelWidth={150} rows={topics.map((t) => ({ label: t.topic, sub: `${t.solved} of ${t.attended} solved`, value: Math.round(t.solveRate), marker: Math.round(t.cls), color: t.d >= 10 ? 'var(--ok)' : t.d <= -10 ? 'var(--warn)' : 'var(--brand)', tip: `${t.topic}: you ${Math.round(t.solveRate)}%, class ${Math.round(t.cls)}%` }))} />
            <p className="mt-4 flex items-start gap-1.5 text-[12px] text-faint"><Info size={13} className="mt-0.5 shrink-0" />Green means well above the class, amber means more practice would help. Topics with only one or two problems are noisy, so read them as a hint.</p>
          </Panel>
          <Panel title="Topic by lab" sub="Share of each topic’s problems you solved in each lab" right={<HeatLegend lo="None solved" hi="All solved" />}>
            <Heatmap rows={topicNames} cols={att.map((r) => short(r.title))} rowWidth={150} cellW={64} cellH={30} cell={(t, col) => { const x = cell.get(`${t}|${col}`); return x ? { v: (x.s / x.n) * 100, label: `${x.s}/${x.n}`, tip: `${t} · ${col}: ${x.s} of ${x.n} solved` } : { v: null, tip: `${t} · ${col}: not set` } }} />
          </Panel>
          <Panel title="Difficulty-wise completion" sub="Share of assigned problems solved, against the class">
            <HBars labelWidth={110} rows={DIFFS.filter((d) => dm[d].assigned > 0).map((d) => ({ label: d, sub: `${dm[d].solved} of ${dm[d].assigned}`, value: Math.round((dm[d].solved / dm[d].assigned) * 100), marker: dc[d].assigned ? Math.round((dc[d].solved / dc[d].assigned) * 100) : undefined, color: d === 'Easy' ? 'var(--ok)' : d === 'Medium' ? 'var(--warn)' : 'var(--err)' }))} />
          </Panel>
        </div>)}

      {view === 'class' && (
        <div className="grid gap-4">
          <Panel title="Where you sit in the class" sub={`${classVals.length} classmates, anonymized. The shaded band is the middle half, the dark tick is the median, and the dot is you.`}>
            <ul className="space-y-4">{METRICS.map((m) => <RangeRow key={m.key} m={m} me={m.f(a)} vals={classVals.map(m.f).filter((v) => v > 0)} />)}</ul>
            <p className="mt-5 flex items-start gap-1.5 text-[12px] text-faint"><Info size={13} className="mt-0.5 shrink-0" />You only ever see your own results plus class-wide statistics. For solving time, left of the median is faster.</p>
          </Panel>
          <Panel title="Class score distribution" sub="Average score per student, in 10-point bands. Your band is highlighted.">
            <div className="flex h-40 items-end gap-2" role="img" aria-label="Distribution of class average scores">{hist.map((n, i) => <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1.5" title={`${i * 10}–${i === 9 ? 100 : i * 10 + 9}%: ${n} student${n === 1 ? '' : 's'}${i === myBin ? ' (includes you)' : ''}`}><span className="num text-[11px] text-muted">{n || ''}</span><div className={cn('w-full rounded-t-md transition-[height]', i === myBin ? 'bg-brand' : 'bg-line2')} style={{ height: `${(n / maxBin) * 100}%`, minHeight: n ? 4 : 0 }} /></div>)}</div>
            <div className="mt-1.5 flex gap-2">{hist.map((_, i) => <span key={i} className={cn('num flex-1 text-center text-[11px]', i === myBin ? 'font-semibold text-brandink' : 'text-faint')}>{i * 10}</span>)}</div>
          </Panel>
        </div>)}
    </Page>
  )
}
void Bars
