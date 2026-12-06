'use client'
import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BarChart3, Info, Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { ALL, DIFFS, agg, boxStats, buildInsights, byDifficulty, filterRecs, problemStats, series, shiftDate, topicStats, type Agg, type Insight } from '@/lib/analytics'
import { type LabRecord } from '@/services/students/types'
import { Filter, fmtDate, opts, uniq, useDataset } from './analytics-bits'
import { type AnalyticsData } from '@/services/students/types'
import { Bars, BoxPlot, ChartCard, HBars, HeatLegend, Heatmap, Lines, Panel, Scatterplot, SERIES } from './charts'
import { Rankings } from './Rankings'
import { Button, Card, EmptyState, Page, Segmented, Sparkline, cn } from './ui'

const TABS = ['Overview', 'Performance', 'Submissions', 'Topics', 'AI assistance', 'Rankings'] as const
type Tab = (typeof TABS)[number]
const RANGES = [{ value: 'all', label: 'All time' }, { value: '90', label: 'Last 90 days' }, { value: '30', label: 'Last 30 days' }, { value: '14', label: 'Last 14 days' }, { value: '7', label: 'Last 7 days' }]
/** Fit a percentage axis to the data with some breathing room, in steps of 10. */
const padDomain = (rows: Record<string, unknown>[]): [number, number] => { const v = rows.flatMap((r) => Object.entries(r).filter(([k, x]) => k !== 'x' && typeof x === 'number').map(([, x]) => x as number)); if (!v.length) return [0, 100]; return [Math.max(0, Math.floor((Math.min(...v) - 6) / 10) * 10), Math.min(100, Math.ceil((Math.max(...v) + 6) / 10) * 10)] }
const GROUP_COLORS = ['var(--brand)', 'var(--c-teal)', 'var(--warn)', 'var(--ai)']

type Kpi = { label: string; value: string; unit?: string; f: (g: Agg) => number; fmt?: (n: number) => string; good: 'up' | 'down' | 'none'; color?: string; hint: string }
const KPIS: Kpi[] = [
  { label: 'Average score', value: 'score', unit: '%', f: (g) => g.score, good: 'up', hint: 'Mean score of students who attended' },
  { label: 'Submission rate', value: 'submitRate', unit: '%', f: (g) => g.submitRate, good: 'up', hint: 'Enrolled students who submitted at least once' },
  { label: 'Acceptance rate', value: 'acceptance', unit: '%', f: (g) => g.acceptance, good: 'up', hint: 'Accepted share of all submissions' },
  { label: 'Average attendance', value: 'attendance', unit: '%', f: (g) => g.attendance, good: 'up', hint: 'Enrolled students who joined the lab' },
  { label: 'First-attempt accuracy', value: 'firstAttempt', unit: '%', f: (g) => g.firstAttempt, good: 'up', hint: 'Attempted problems accepted on the first submission' },
  { label: 'Avg solving time', value: 'solveMin', unit: 'min', f: (g) => g.solveMin, good: 'down', hint: 'Mean minutes to an accepted solution' },
  { label: 'Avg code quality', value: 'quality', unit: '/100', f: (g) => g.quality, good: 'up', hint: 'Mean quality score of accepted solutions' },
  { label: 'AI assistance rate', value: 'aiRate', unit: '%', f: (g) => g.aiRate, good: 'none', color: 'var(--ai)', hint: 'Attempted problems with a request recorded by LabCode’s assistant' },
]

function KpiCard({ k, ag, ser, idx }: { k: Kpi; ag: Agg; ser: ReturnType<typeof series>; idx: number }) {
  const v = k.f(ag), cur = ser[idx], prev = idx > 0 ? ser[idx - 1] : null
  const d = cur && prev ? Math.round((k.f(cur.g) - k.f(prev.g)) * 10) / 10 : null
  const good = d === null || d === 0 || k.good === 'none' ? null : (k.good === 'up') === (d > 0)
  const Ic = d === null || d === 0 ? Minus : d > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <div className="group relative rounded-card border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(16_24_40/.03)] transition-colors hover:border-line2" title={k.hint}>
      <div className="text-[12px] font-medium text-muted">{k.label}</div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-1"><span className="num text-[28px] font-semibold leading-none tracking-[-0.03em]" style={k.color ? { color: k.color } : undefined}>{ag.n ? (k.label === 'Avg solving time' ? v.toFixed(1) : Math.round(v)) : '–'}</span>{ag.n > 0 && <span className="num text-[12px] text-muted">{k.unit}</span>}</div>
          <div className={cn('mt-2 inline-flex items-center gap-0.5 rounded-md px-1 py-[1px] text-[11.5px] font-medium', good === null ? 'bg-sunken text-muted' : good ? 'bg-oksoft text-ok' : 'bg-errsoft text-err')} title={cur && prev ? `${cur.a.short} vs ${prev.a.short}` : 'Needs two labs to compare'}>
            <Ic size={12} strokeWidth={2.25} />{d === null ? 'n/a' : `${Math.abs(d)}${k.unit === '%' ? ' pts' : k.unit === 'min' ? ' min' : ''}`}
          </div>
        </div>
        <div className="mb-1 w-[88px] shrink-0">{ser.length > 1 && <Sparkline data={ser.map((s) => k.f(s.g))} color={k.color ?? 'var(--brand)'} height={32} />}</div>
      </div>
    </div>
  )
}

const TONE = { ok: { i: TrendingUp, c: 'text-ok bg-oksoft' }, warn: { i: AlertTriangle, c: 'text-warn bg-warnsoft' }, neutral: { i: Info, c: 'text-muted bg-sunken' }, ai: { i: Sparkles, c: 'text-ai bg-aisoft' } } as const
function Insights({ list, go }: { list: Insight[]; go: (t: Tab) => void }) {
  return (
    <Panel title="Insights" sub="Generated from the figures in view. Each shows its evidence.">
      {list.length === 0 ? <p className="text-[13px] text-muted">Not enough labs in this view to draw comparisons.</p> : (
        <ul className="divide-y divide-line">{list.map((i) => { const T = TONE[i.tone], I = i.id === 'time' && i.tone === 'ok' ? TrendingDown : T.i; return (
          <li key={i.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg', T.c)}><I size={14} /></span>
            <div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium">{i.title}</div><p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{i.evidence}</p></div>
            {i.tab && <button onClick={() => go((i.tab === 'Topics' ? 'Topics' : i.tab) as Tab)} className="shrink-0 pt-0.5 text-[12px] font-medium text-brandink hover:underline">View</button>}</li>) })}</ul>)}
    </Panel>
  )
}

export function Reports({ data }: { data: AnalyticsData }) {
  const ds = useDataset(data)
  const [tab, setTab] = useState<Tab>('Overview')
  const [range, setRange] = useState('all'), [branch, setBranch] = useState(ALL), [sem, setSem] = useState(ALL), [subject, setSubject] = useState(data.labs.some((l) => l.subject === 'Data Structures Lab') ? 'Data Structures Lab' : ALL), [group, setGroup] = useState(ALL), [lab, setLab] = useState(ALL)
  const [timeBy, setTimeBy] = useState<'lab' | 'difficulty'>('lab')
  const from = range === 'all' ? undefined : shiftDate(data.today, -Number(range))
  const base = useMemo(() => filterRecs(ds.recs, { from, branch, semester: sem, subject, group }), [ds, from, branch, sem, subject, group])
  const focus = useMemo(() => (lab === ALL ? base : base.filter((r) => r.key === lab)), [base, lab])
  const ser = useMemo(() => series(base, ds.assess), [base, ds.assess])
  const ag = useMemo(() => agg(focus), [focus])
  const idx = lab === ALL ? ser.length - 1 : ser.findIndex((s) => s.a.key === lab)
  const insights = useMemo(() => buildInsights(base, ds.assess), [base, ds.assess])
  const groups = useMemo(() => uniq(base.map((r) => r.group)), [base])
  const labOpts = useMemo(() => [{ value: ALL, label: 'All labs' }, ...ser.map((s) => ({ value: s.a.key, label: `${s.a.short} · ${s.a.title.split(' · ')[1] ?? ''}` }))], [ser])
  const filtering = range !== 'all' || branch !== ALL || sem !== ALL || group !== ALL || lab !== ALL
  const reset = () => { setRange('all'); setBranch(ALL); setSem(ALL); setGroup(ALL); setLab(ALL) }
  const lines = (f: (g: Agg) => number) => ser.map((s) => ({ x: s.a.short, 'All groups': f(s.g) || null, ...Object.fromEntries(groups.map((g) => { const gs = series(base.filter((r) => r.group === g && r.key === s.a.key), ds.assess)[0]; return [g, gs ? f(gs.g) || null : null] })) }))
  const scoreLines = useMemo(() => lines((g) => g.score), [ser, base, groups]) // eslint-disable-line react-hooks/exhaustive-deps
  const attLines = useMemo(() => lines((g) => g.attendance), [ser, base, groups]) // eslint-disable-line react-hooks/exhaustive-deps
  const lineSpecs = [{ key: 'All groups', label: 'All groups', color: 'var(--ink)', width: 2.5 }, ...(groups.length > 1 ? groups.map((g, i) => ({ key: g, label: g, color: GROUP_COLORS[i % 4], width: 1.75 })) : [])]
  const legendOf = lineSpecs.map((l) => ({ label: l.label, color: l.color }))
  const selKey = lab === ALL ? undefined : ser.find((s) => s.a.key === lab)?.a.short

  const hist = useMemo(() => { const per = new Map<string, number[]>(); for (const r of focus) if (r.attended) { const l = per.get(r.sid); if (l) l.push(r.score); else per.set(r.sid, [r.score]) } const bins = Array.from({ length: 10 }, (_, i) => ({ x: `${i * 10}–${i === 9 ? 100 : i * 10 + 9}`, Students: 0 })); for (const v of per.values()) bins[Math.min(9, Math.floor((v.reduce((a, b) => a + b, 0) / v.length) / 10))].Students++; return { bins, n: per.size, med: per.size ? [...per.values()].map((v) => v.reduce((a, b) => a + b, 0) / v.length).sort((a, b) => a - b)[Math.floor(per.size / 2)] : 0 } }, [focus])
  const groupCmp = useMemo(() => { const gs = groups.map((g) => ({ g, a: agg(focus.filter((r) => r.group === g)) })); return ['Score', 'Attendance', 'Accuracy', 'Completion'].map((m) => ({ x: m, ...Object.fromEntries(gs.map(({ g, a }) => [g, Math.round(m === 'Score' ? a.score : m === 'Attendance' ? a.attendance : m === 'Accuracy' ? a.acceptance : a.completion)])) })) }, [focus, groups])
  const outcomes = useMemo(() => ser.map((s) => { const rs = base.filter((r) => r.key === s.a.key && r.attended); const c = { WA: 0, CE: 0, RE: 0, TLE: 0 }; let ac = 0; for (const r of rs) for (const p of r.problems) { if (p.solved) ac++; for (const f of p.fails) c[f]++ } return { x: s.a.short, Accepted: ac, 'Wrong answer': c.WA, 'Compile error': c.CE, 'Runtime error': c.RE, 'Time limit': c.TLE } }), [ser, base])
  const probs = useMemo(() => problemStats(focus).filter((p) => p.attempted > 0).sort((a, b) => a.acceptance - b.acceptance), [focus])
  const topics = useMemo(() => topicStats(focus).sort((a, b) => a.acceptance - b.acceptance), [focus])
  const heatCell = useMemo(() => { const m = new Map<string, { att: number; sol: number }>(); for (const r of base) if (r.attended) for (const p of r.problems) { const k = `${p.topic}|${r.key}`; const c = m.get(k) ?? { att: 0, sol: 0 }; c.att++; if (p.solved) c.sol++; m.set(k, c) } return m }, [base])
  const topicRows = useMemo(() => uniq(base.flatMap((r) => r.problems.map((p) => p.topic))), [base])
  const boxes = useMemo(() => timeBy === 'lab' ? ser.map((s, i) => ({ label: s.a.short, box: boxStats(base.filter((r) => r.key === s.a.key).flatMap((r) => r.problems.filter((p) => p.solved).map((p) => p.mins))), color: SERIES[0] ?? '', i })) : DIFFS.map((d, i) => ({ label: d, box: boxStats(focus.flatMap((r) => r.problems.filter((p) => p.solved && p.diff === d).map((p) => p.mins))), color: [ 'var(--ok)', 'var(--warn)', 'var(--err)'][i], i })).filter((g) => g.box), [timeBy, ser, base, focus])
  const aiLines = useMemo(() => { const tiers = DIFFS.filter((d) => byDifficulty(base)[d].attempted >= 15); return { tiers, data: ser.map((s) => { const rs = base.filter((r) => r.key === s.a.key); const bd = byDifficulty(rs); return { x: s.a.short, 'All problems': s.g.aiRate || null, ...Object.fromEntries(tiers.map((d) => [d, bd[d].attempted ? Math.round((bd[d].aiP / bd[d].attempted) * 1000) / 10 : null])) } }) } }, [ser, base])
  const scatter = useMemo(() => { const per = new Map<string, LabRecord[]>(); for (const r of focus) { const l = per.get(r.sid); if (l) l.push(r); else per.set(r.sid, [r]) } return [...per].map(([sid, rs]) => ({ a: agg(rs), name: ds.students.get(sid)?.name ?? '' })).filter((x) => x.a.attended > 0 && x.a.attempted > 0).map((x) => ({ x: Math.round((x.a.ai / x.a.attempted) * 100) / 100, y: Math.round(x.a.score), name: x.name })) }, [focus, ds])
  const diffAi = useMemo(() => byDifficulty(focus), [focus])

  return (
    <Page className="max-w-[1320px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="eyebrow">Insights · Analytics</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Reports &amp; Analytics</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">Class performance across completed labs, with the evidence behind every number.</p></div>
        <Button icon={<BarChart3 size={14} />} onClick={() => setTab('Rankings')}>Student rankings</Button>
      </header>

      <div className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-y border-line bg-bg/90 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8" role="group" aria-label="Report filters">
        <Filter label="Range" value={range} onChange={setRange} options={RANGES} width={170} />
        <Filter label="Branch" value={branch} onChange={(v) => { setBranch(v); setLab(ALL) }} options={opts('All', uniq(data.labs.map((l) => l.branch)))} width={170} />
        <Filter label="Semester" value={sem} onChange={(v) => { setSem(v); setLab(ALL) }} options={opts('All', uniq(data.labs.map((l) => l.semester)))} width={170} />
        <Filter label="Subject" value={subject} onChange={(v) => { setSubject(v); setLab(ALL) }} options={opts('All', uniq(data.labs.map((l) => l.subject)))} width={230} />
        <Filter label="Group" value={group} onChange={(v) => { setGroup(v); setLab(ALL) }} options={opts('All', uniq(data.labs.map((l) => l.group)))} width={140} />
        <Filter label="Lab" value={lab} onChange={setLab} options={labOpts} width={270} />
        {filtering && <Button v="ghost" size="sm" onClick={reset}>Reset</Button>}
        <span className="num ml-auto hidden text-[12px] text-muted lg:block">{ser.length} lab{ser.length === 1 ? '' : 's'} · {new Set(focus.map((r) => r.sid)).size} students{from ? ` · since ${fmtDate(from)}` : ''}</span>
      </div>

      {base.length === 0 ? (
        <Card><EmptyState icon={<BarChart3 size={18} />} title="No completed labs match" text="Widen the date range or clear a filter to see analytics." action={<Button onClick={reset}>Reset filters</Button>} /></Card>
      ) : <>
        <section aria-label="Key metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{KPIS.map((k) => <KpiCard key={k.label} k={k} ag={ag} ser={ser} idx={idx} />)}</section>
        <p className="-mt-3 text-[12px] text-faint">Changes compare {idx > 0 ? `${ser[idx]?.a.short} with ${ser[idx - 1]?.a.short}` : 'the latest lab with the one before it, once there are two'}. Figures are prototype analytics derived from each lab’s recorded results.</p>

        <div role="tablist" aria-label="Report sections" className="flex gap-1 overflow-x-auto border-b border-line">
          {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('relative -mb-px shrink-0 px-3 py-3 text-[13px] font-medium transition-colors', tab === t ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand' : 'text-muted hover:text-ink')}>{t}</button>)}
        </div>

        {tab === 'Overview' && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <ChartCard title="Average score per lab" sub="Mean score of students who attended" legend={legendOf} height={270} className="lg:row-span-1">
              <Lines data={scoreLines} lines={lineSpecs} unit="%" domain={padDomain(scoreLines)} refX={selKey} />
            </ChartCard>
            <Insights list={insights} go={setTab} />
            <ChartCard title="Score distribution" sub={`Each student's average score${lab !== ALL ? ' in this lab' : ''}, in 10-point bands`} height={250} note={hist.n ? <>Median student average: <span className="num font-medium text-ink2">{Math.round(hist.med)}%</span> across {hist.n} students.</> : undefined}>
              <Bars data={hist.bins} bars={[{ key: 'Students', label: 'Students', color: 'var(--brand)' }]} tipTitle={(l) => `${l}% average score`} />
            </ChartCard>
          </div>)}

        {tab === 'Performance' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard title="Group comparison" sub="Each group on the same labs" legend={groups.map((g, i) => ({ label: g, color: GROUP_COLORS[i % 4] }))} height={250} note={groups.length < 2 ? 'Only one group is in view. Clear the group filter to compare groups.' : 'Groups sat the same lab titles, so these are like-for-like.'}>
              <Bars data={groupCmp} bars={groups.map((g, i) => ({ key: g, label: g, color: GROUP_COLORS[i % 4] }))} unit="%" domain={[0, 100]} />
            </ChartCard>
            <ChartCard title="Attendance trend" sub="Share of enrolled students who joined each lab" legend={legendOf} height={250}>
              <Lines data={attLines} lines={lineSpecs} unit="%" domain={padDomain(attLines)} refX={selKey} />
            </ChartCard>
            <ChartCard className="lg:col-span-2" title="Solving time distribution" sub="Minutes to an accepted solution. Box: middle 50%. Line: median. Whiskers: 1.5 × IQR. Circles: outliers." height={290}
              right={<Segmented label="Group by" value={timeBy} onChange={setTimeBy} options={[{ value: 'lab', label: 'By lab' }, { value: 'difficulty', label: 'By difficulty' }]} />}>
              <BoxPlot groups={boxes} height={290} />
            </ChartCard>
          </div>)}

        {tab === 'Submissions' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard title="Submission outcomes" sub="Every submission in each lab" height={290} legend={[{ label: 'Accepted', color: 'var(--ok)' }, { label: 'Wrong answer', color: 'var(--err)' }, { label: 'Compile error', color: 'var(--warn)' }, { label: 'Runtime error', color: 'var(--ai)' }, { label: 'Time limit', color: 'var(--c-slate)' }]}>
              <Bars data={outcomes} stacked bars={[{ key: 'Accepted', label: 'Accepted', color: 'var(--ok)' }, { key: 'Wrong answer', label: 'Wrong answer', color: 'var(--err)' }, { key: 'Compile error', label: 'Compile error', color: 'var(--warn)' }, { key: 'Runtime error', label: 'Runtime error', color: 'var(--ai)' }, { key: 'Time limit', label: 'Time limit', color: 'var(--c-slate)' }]} />
            </ChartCard>
            <Panel title="Problem acceptance rates" sub={`Accepted share of submissions, lowest first${lab !== ALL ? '' : ' · top 10 hardest'}`}>
              {probs.length === 0 ? <p className="text-[13px] text-muted">No submissions in this view.</p> : <HBars labelWidth={190} rows={probs.slice(0, 10).map((p) => ({ label: p.title, sub: `${p.lab} · ${p.topic} · ${p.subs} submissions`, value: Math.round(p.acceptance), color: p.acceptance < 35 ? 'var(--err)' : p.acceptance < 50 ? 'var(--warn)' : 'var(--ok)', tip: `${p.title}: ${p.acceptance}% accepted · ${p.solved} solved of ${p.attended} students · avg ${p.avgMins || '–'} min` }))} />}
            </Panel>
          </div>)}

        {tab === 'Topics' && (
          <div className="grid gap-5">
            <Panel title="Topic performance by lab" sub="Share of students who solved a problem on the topic. Empty cells mean the topic wasn't set in that lab." right={<HeatLegend accent="var(--ok)" lo="Few solved" hi="Most solved" />}>
              <Heatmap rows={topicRows} cols={ser.map((s) => s.a.short)} rowWidth={160} cellW={64} cellH={32} cell={(t, col) => { const s = ser.find((x) => x.a.short === col)!, c = heatCell.get(`${t}|${s.a.key}`); return c && c.att ? { v: (c.sol / c.att) * 100, label: `${Math.round((c.sol / c.att) * 100)}`, tip: `${t} · ${col}: ${c.sol} of ${c.att} solved (${Math.round((c.sol / c.att) * 100)}%)` } : { v: null, tip: `${t} · ${col}: not set` } }} />
            </Panel>
            <Panel title="Acceptance by topic" sub="Accepted share of submissions. Lower means more failed attempts per solution."><HBars labelWidth={170} rows={topics.map((t) => ({ label: t.topic, sub: `${t.subs} submissions · ${Math.round(t.solveRate)}% solved`, value: Math.round(t.acceptance), color: t.acceptance < 35 ? 'var(--err)' : t.acceptance < 50 ? 'var(--warn)' : 'var(--ok)' }))} /></Panel>
          </div>)}

        {tab === 'AI assistance' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-card border border-line bg-sunken/50 px-4 py-3 text-[12.5px] leading-relaxed text-muted lg:col-span-2"><Info size={15} className="mt-0.5 shrink-0 text-faint" /><span>These charts count requests made through LabCode’s built-in assistant only. They cannot see outside tools, and an association between assistance and scores is not evidence that one causes the other.</span></div>
            <ChartCard title="Recorded AI assistance over time" sub="Attempted problems with at least one recorded request" height={260} legend={[{ label: 'All problems', color: 'var(--ai)' }, ...aiLines.tiers.map((d, i) => ({ label: d, color: ['var(--ok)', 'var(--warn)', 'var(--err)'][DIFFS.indexOf(d)] ?? SERIES[i] }))]}>
              <Lines data={aiLines.data} lines={[{ key: 'All problems', label: 'All problems', color: 'var(--ai)', width: 2.5 }, ...aiLines.tiers.map((d) => ({ key: d, label: d, color: ['var(--ok)', 'var(--warn)', 'var(--err)'][DIFFS.indexOf(d)], width: 1.5 }))]} unit="%" domain={[0, 'auto']} refX={selKey} />
            </ChartCard>
            <Panel title="By problem difficulty" sub="Recorded requests per attempted problem"><HBars labelWidth={110} unit="" max={Math.max(1, ...DIFFS.map((d) => diffAi[d].attempted ? diffAi[d].ai / diffAi[d].attempted : 0)) * 1.25} rows={DIFFS.filter((d) => diffAi[d].attempted > 0).map((d) => ({ label: d, sub: `${diffAi[d].attempted} attempted problems`, value: Math.round((diffAi[d].ai / diffAi[d].attempted) * 100) / 100, color: 'var(--ai)', tip: `${d}: ${diffAi[d].ai} requests across ${diffAi[d].attempted} attempted problems` }))} /></Panel>
            <ChartCard className="lg:col-span-2" title="Recorded AI assistance and scores" sub="One dot per student. Descriptive only: it does not show that assistance changed results." height={300} note="Students who find a lab harder may both ask for help more and score lower, so any pattern here has several possible explanations. Use it to start conversations, not to judge individuals.">
              <Scatterplot data={scatter} xLabel="Recorded requests per attempted problem" yLabel="Average score" yUnit="%" />
            </ChartCard>
          </div>)}

        {tab === 'Rankings' && <Rankings ds={ds} />}
      </>}
    </Page>
  )
}
