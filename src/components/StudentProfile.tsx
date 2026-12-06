'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Info, Sparkles, StickyNote, Trash2, X } from 'lucide-react'
import { OUTCOME_LABEL, QUALITY_CRITERIA, agg, byDifficulty, DIFFS, qualityBreakdown, series, short, topicStats } from '@/lib/analytics'
import type { Submission } from '@/services/submissions/types'
import type { AiRequest, AnalyticsData, LabRecord } from '@/services/students/types'
import { fmtDay } from '@/lib/session-types'
import { Field, Textarea } from './forms'
import { Filter, fmtDate, opts, pct, useDataset } from './analytics-bits'
import { useStored } from './monitor-bits'
import { Bars, ChartCard, Heatmap, HBars, HeatLegend, Lines, Move, SERIES, StatCard } from './charts'
import { Avatar, Badge, Button, Card, Page, Sparkline, cn, diffTone } from './ui'

const TABS = ['Overview', 'Lab History', 'Submissions', 'Code Quality', 'AI Assistance'] as const
type Tab = (typeof TABS)[number]
const STATUS_TONE = { Accepted: 'ok', 'Wrong answer': 'err', 'Compile error': 'warn', 'Runtime error': 'err', 'Time limit': 'warn' } as const
type Note = { id: string; at: string; tag: string; text: string }
const TAGS = ['Praise', 'Concern', 'Follow-up'] as const

function Sec({ title, sub, right, children, className }: { title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section aria-label={title} className={cn('rounded-card border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(16_24_40/.03)]', className)}><div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-[14px] font-semibold tracking-[-0.01em]">{title}</h3>{sub && <p className="mt-0.5 text-[12.5px] text-muted">{sub}</p>}</div>{right}</div>{children}</section>
}
const delta = (a: number, b: number, unit = '', lowerIsBetter = false) => { const d = Math.round((a - b) * 10) / 10, good = lowerIsBetter ? d < 0 : d > 0, bad = lowerIsBetter ? d > 0 : d < 0; return <span className={cn('num text-[11.5px] font-medium', good ? 'text-ok' : bad ? 'text-err' : 'text-faint')}>{d > 0 ? '+' : ''}{d}{unit} vs class</span> }

export function StudentProfile({ data, roll, submissions, aiRequests }: { data: AnalyticsData; roll: string; submissions: Submission[]; aiRequests: AiRequest[] }) {
  const ds = useDataset(data)
  const st = data.students.find((s) => s.rollNo === roll)!
  const [tab, setTab] = useState<Tab>('Overview')
  const rk = ds.ranks.get(st.id)
  const mine = useMemo(() => (ds.bySid.get(st.id) ?? []).slice().sort((a, b) => a.date.localeCompare(b.date)), [ds, st.id])
  const pool = useMemo(() => ds.pools.find((p) => p.key === rk?.pool), [ds, rk])
  const peers = useMemo(() => { const keys = new Set(pool?.assessments.map((a) => a.key)); return ds.recs.filter((r) => keys.has(r.key)) }, [ds, pool])
  const a = useMemo(() => agg(mine), [mine]), c = useMemo(() => agg(peers), [peers])
  const clsSeries = useMemo(() => new Map(series(peers, ds.assess).map((x) => [x.a.key, x.g])), [peers, ds.assess])
  const [notes, setNotes] = useStored<Note[]>('lc-feedback:' + roll, [])

  return (
    <Page className="max-w-[1180px] space-y-6">
      <div>
        <Link href="/students" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink"><ArrowLeft size={13} />Students</Link>
        <header className="mt-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={st.name} size={52} color="#4f46e5" />
            <div className="min-w-0"><h1 className="truncate text-[24px] font-semibold leading-tight tracking-[-0.025em]">{st.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-muted"><span className="font-mono text-[12px]">{st.rollNo}</span><Badge>{st.branch}</Badge><Badge>{st.semester}</Badge><Badge mono>{st.group}</Badge><span className="text-faint">{st.academicYear}</span></div></div>
          </div>
          {rk ? (
            <div className="flex items-center gap-5 rounded-card border border-line bg-surface px-5 py-3.5">
              <div><div className="eyebrow">Class rank</div><div className="mt-1 flex items-baseline gap-1.5"><span className="num text-[28px] font-semibold leading-none tracking-[-0.02em]">#{rk.rank}</span><span className="num text-[13px] text-muted">of {rk.of}</span><Move d={rk.prev !== null ? rk.prev - rk.rank : null} className="ml-1" /></div></div>
              <div className="h-10 w-px bg-line" />
              <div><div className="eyebrow">Percentile</div><div className="mt-1 text-[13px]"><span className="num text-[20px] font-semibold tracking-[-0.01em]">{rk.percentile}</span><span className="text-muted">th · ahead of {rk.percentile}% of the class</span></div></div>
              {rk.hist.length > 1 && <div className="hidden w-24 sm:block"><Sparkline data={rk.hist.map((r) => -r)} height={30} /><div className="mt-0.5 text-center text-[10.5px] text-faint">rank trend</div></div>}
            </div>) : <Badge>Unranked: no completed labs yet</Badge>}
        </header>
      </div>

      <div role="tablist" aria-label="Profile sections" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('relative -mb-px shrink-0 px-3 py-3 text-[13px] font-medium transition-colors', tab === t ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand' : 'text-muted hover:text-ink')}>{t}</button>)}
      </div>

      {mine.length === 0 ? <Card><p className="text-[13px] text-muted">{st.name} has no completed labs yet, so there is nothing to analyse. Results appear here once a session they are enrolled in has ended.</p></Card> : <>
        {tab === 'Overview' && <Overview st={st} mine={mine} peers={peers} a={a} c={c} clsSeries={clsSeries} notes={notes} setNotes={setNotes} />}
        {tab === 'Lab History' && <LabHistory mine={mine} clsSeries={clsSeries} rk={rk} pool={pool?.assessments.map((x) => x.short) ?? []} />}
        {tab === 'Submissions' && <Submissions rows={submissions} mine={mine} />}
        {tab === 'Code Quality' && <Quality sid={st.id} mine={mine} peers={peers} a={a} c={c} clsSeries={clsSeries} />}
        {tab === 'AI Assistance' && <AiTab hist={aiRequests} mine={mine} peers={peers} a={a} c={c} />}
      </>}
    </Page>
  )
}

type Common = { mine: LabRecord[] }
function Overview({ st, mine, peers, a, c, clsSeries, notes, setNotes }: Common & { st: { name: string }; peers: LabRecord[]; a: ReturnType<typeof agg>; c: ReturnType<typeof agg>; clsSeries: Map<string, ReturnType<typeof agg>>; notes: Note[]; setNotes: (f: (n: Note[]) => Note[]) => void }) {
  const hist = mine.map((r) => ({ x: short(r.title), You: r.attended ? r.score : null, 'Class average': clsSeries.get(r.key)?.score ?? null }))
  const topics = useMemo(() => { const cm = new Map(topicStats(peers).map((t) => [t.topic, t])); return topicStats(mine).filter((t) => t.attended >= 2).map((t) => ({ ...t, cls: cm.get(t.topic)?.solveRate ?? 0, d: t.solveRate - (cm.get(t.topic)?.solveRate ?? 0) })).sort((x, y) => y.d - x.d) }, [mine, peers])
  const dm = byDifficulty(mine), dc = byDifficulty(peers)
  const attRate = (r: LabRecord[]) => (r.length ? Math.round((r.filter((x) => x.attended).length / r.length) * 100) : 0)
  // Submission activity by weekday and week, from the dates this student submitted on.
  const days = useMemo(() => { const m = new Map<string, number>(); for (const r of mine) if (r.attended) m.set(r.date, (m.get(r.date) ?? 0) + r.problems.reduce((s, p) => s + p.subs, 0)); return m }, [mine])
  const weeks = useMemo(() => { const last = mine[mine.length - 1].date, d = new Date(last + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return Array.from({ length: 8 }, (_, i) => { const w = new Date(d); w.setDate(w.getDate() - 7 * (7 - i)); return w }) }, [mine])
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const [text, setText] = useState(''), [tag, setTag] = useState<string>('Follow-up')
  const weak = topics.length ? topics[topics.length - 1] : null
  const add = () => { if (!text.trim()) return; setNotes((n) => [{ id: String(Date.now()), at: new Date().toISOString().slice(0, 10), tag, text: text.trim().slice(0, 600) }, ...n]); setText('') }
  return (
    <div className="space-y-5">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <StatCard label="Avg score" value={Math.round(a.score)} unit="%" sub={delta(a.score, c.score, '')} />
        <StatCard label="Attendance" value={Math.round(a.attendance)} unit="%" sub={delta(a.attendance, c.attendance, '')} />
        <StatCard label="Accuracy" value={Math.round(a.acceptance)} unit="%" sub={delta(a.acceptance, c.acceptance, '')} />
        <StatCard label="Problems solved" value={a.solved} unit={`/ ${a.assigned}`} sub={`${Math.round(a.completion)}% completion`} />
        <StatCard label="Avg solve time" value={a.solveMin.toFixed(1)} unit="min" sub={delta(a.solveMin, c.solveMin, 'm', true)} />
        <StatCard label="Code quality" value={Math.round(a.quality)} unit="/ 100" sub={delta(a.quality, c.quality, '')} />
        <StatCard label="AI assistance" value={Math.round(a.aiRate)} unit="%" tone="ai" sub={`${a.ai} recorded request${a.ai === 1 ? '' : 's'}`} />
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Performance history" sub="Score in each lab against the class average" legend={[{ label: st.name.split(' ')[0], color: SERIES[0] }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]} height={240}>
          <Lines data={hist} lines={[{ key: 'You', label: st.name.split(' ')[0], color: SERIES[0] }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} unit="%" domain={[0, 100]} gaps />
        </ChartCard>
        <Sec title="Attendance history" sub={`${mine.filter((r) => r.attended).length} of ${mine.length} labs attended · class ${attRate(peers)}%`}>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Attendance by lab">{mine.map((r) => (
            <li key={r.lab} className={cn('rounded-lg border px-2 py-2.5 text-center', r.attended ? 'border-ok/25 bg-oksoft' : 'border-err/25 bg-errsoft')} title={`${r.title} · ${fmtDate(r.date)}`}>
              <div className="num text-[12px] font-semibold text-ink2">{short(r.title).replace('Lab ', 'L')}</div><div className={cn('mt-1 flex items-center justify-center gap-1 text-[11px] font-medium', r.attended ? 'text-ok' : 'text-err')}>{r.attended ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}{r.attended ? 'Present' : 'Absent'}</div><div className="mt-0.5 text-[10.5px] text-faint">{fmtDate(r.date)}</div></li>))}</ul>
          <div className="mt-5"><div className="eyebrow mb-2">Submission activity · last 8 weeks</div>
            <Heatmap rows={wd} cols={weeks.map((w) => fmtDate(iso(w)))} rowWidth={40} cellW={52} cellH={20} accent="var(--brand)" cell={(r, col) => { const w = weeks[weeks.findIndex((x) => fmtDate(iso(x)) === col)], d = new Date(w); d.setDate(d.getDate() + wd.indexOf(r)); const n = days.get(iso(d)); return { v: n === undefined ? null : Math.min(100, n * 10), label: n === undefined ? undefined : String(n), tip: `${fmtDate(iso(d), { weekday: 'short', month: 'short', day: 'numeric' })}: ${n === undefined ? 'no lab' : `${n} submission${n === 1 ? '' : 's'}`}` } }} />
          </div>
        </Sec>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Sec title="Personal vs class" sub="Bars show this student. The dark tick marks the class average." >
          <HBars labelWidth={120} rows={[
            { label: 'Average score', value: Math.round(a.score), marker: Math.round(c.score) }, { label: 'Attendance', value: Math.round(a.attendance), marker: Math.round(c.attendance) },
            { label: 'Accuracy', value: Math.round(a.acceptance), marker: Math.round(c.acceptance) }, { label: 'Completion', value: Math.round(a.completion), marker: Math.round(c.completion) }, { label: 'Code quality', value: Math.round(a.quality), marker: Math.round(c.quality) },
            { label: 'First-attempt', value: Math.round(a.firstAttempt), marker: Math.round(c.firstAttempt) }]} />
        </Sec>
        <Sec title="Difficulty-wise completion" sub="Share of assigned problems solved, by difficulty">
          <HBars labelWidth={120} rows={DIFFS.filter((d) => dm[d].assigned > 0).map((d) => ({ label: d, sub: `${dm[d].solved} of ${dm[d].assigned} solved`, value: Math.round((dm[d].solved / dm[d].assigned) * 100), marker: dc[d].assigned ? Math.round((dc[d].solved / dc[d].assigned) * 100) : undefined, color: d === 'Easy' ? 'var(--ok)' : d === 'Medium' ? 'var(--warn)' : 'var(--err)' }))} />
          <p className="mt-3 text-[12px] text-faint">Only difficulties that appeared in completed labs are shown.</p>
        </Sec>
      </div>
      <Sec title="Topic strengths and weaknesses" sub="Share of problems solved per topic, with the class average as a marker. Needs at least two problems per topic.">
        {topics.length === 0 ? <p className="text-[13px] text-muted">Not enough problems per topic yet.</p> : (
          <HBars labelWidth={150} rows={topics.map((t) => ({ label: t.topic, sub: `${t.solved} of ${t.attended} solved`, value: Math.round(t.solveRate), marker: Math.round(t.cls), color: t.d >= 10 ? 'var(--ok)' : t.d <= -10 ? 'var(--warn)' : 'var(--brand)', badge: t.d >= 10 ? <Badge tone="ok">Strength</Badge> : t.d <= -10 ? <Badge tone="warn">Focus</Badge> : <span className="w-[60px]" /> }))} />)}
      </Sec>
      <Sec title="Teacher feedback" sub="Private notes. Saved on this device only." right={<StickyNote size={15} className="text-faint" />}>
        {weak && weak.d <= -10 && <p className="mb-3 flex items-start gap-2 rounded-lg bg-sunken px-3 py-2 text-[12.5px] text-ink2"><Info size={14} className="mt-0.5 shrink-0 text-faint" /><span>Suggested focus: <span className="font-medium">{weak.topic}</span>. {Math.round(weak.solveRate)}% solved against a class average of {Math.round(weak.cls)}%, across {weak.attended} problems.</span></p>}
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <Field label="Add feedback" htmlFor="fb"><Textarea id="fb" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="What went well, what to work on, or a follow-up for the next lab" /></Field>
          <div className="flex items-end gap-2 sm:flex-col sm:items-stretch"><Filter label="Tag" value={tag} onChange={setTag} options={TAGS.map((t) => ({ value: t, label: t }))} width={140} /><Button v="primary" onClick={add} disabled={!text.trim()}>Save note</Button></div>
        </div>
        {notes.length > 0 && <ul className="mt-4 divide-y divide-line rounded-lg border border-line">{notes.map((n) => <li key={n.id} className="flex items-start gap-3 px-3.5 py-3 text-[13px]"><Badge tone={n.tag === 'Praise' ? 'ok' : n.tag === 'Concern' ? 'warn' : 'brand'}>{n.tag}</Badge><div className="min-w-0 flex-1"><p className="whitespace-pre-wrap text-ink2">{n.text}</p><div className="mt-1 text-[11.5px] text-faint">{fmtDay(n.at, { month: 'short', day: 'numeric', year: 'numeric' })}</div></div><button aria-label="Delete note" onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))} className="rounded-md p-1.5 text-faint hover:bg-hover hover:text-err"><Trash2 size={14} /></button></li>)}</ul>}
      </Sec>
    </div>
  )
}

function LabHistory({ mine, clsSeries, rk, pool }: Common & { clsSeries: Map<string, ReturnType<typeof agg>>; rk?: { hist: number[]; of: number }; pool: string[] }) {
  const maxP = Math.max(...mine.map((r) => r.problems.length), 1)
  const rankData = rk ? rk.hist.map((r, i) => ({ x: pool[i] ?? `Lab ${i + 1}`, Rank: r })) : []
  return (
    <div className="space-y-5">
      <Card pad="p-0" className="overflow-hidden" aria-label="Lab history table">
        <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-[13px]">
          <thead><tr className="border-b border-line bg-sunken/60 text-left">{['Lab', 'Date', 'Attended', 'Score', 'vs class', 'Solved', 'Accuracy', 'Solve time', 'Quality', 'AI'].map((h, i) => <th key={h} scope="col" className={cn('eyebrow px-3 py-2.5 font-medium', i === 0 && 'pl-4', i >= 3 && 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>{mine.slice().reverse().map((r) => { const g = agg([r]), cl = clsSeries.get(r.key); return (
            <tr key={r.lab} className="border-b border-line last:border-0 hover:bg-hover/60">
              <td className="py-2.5 pl-4 pr-3"><div className="font-medium">{r.title}</div><div className="text-[11.5px] text-faint">{r.lab} · {r.group}</div></td><td className="px-3 text-muted">{fmtDate(r.date)}</td>
              <td className="px-3">{r.attended ? <span className="inline-flex items-center gap-1 text-ok"><Check size={13} />Present</span> : <span className="inline-flex items-center gap-1 text-err"><X size={13} />Absent</span>}</td>
              {r.attended ? <>
                <td className="num px-3 text-right font-medium">{r.score}%</td><td className="px-3 text-right">{cl ? delta(r.score, cl.score, '') : null}</td>
                <td className="num px-3 text-right text-ink2">{g.solved}<span className="text-faint">/{g.assigned}</span></td><td className="num px-3 text-right text-ink2">{pct(g.acceptance)}</td><td className="num px-3 text-right text-ink2">{g.solveMin ? `${g.solveMin} min` : '–'}</td><td className="num px-3 text-right text-ink2">{g.quality ? Math.round(g.quality) : '–'}</td><td className="num px-3 text-right text-ai">{g.ai}</td></>
                : <td colSpan={7} className="px-3 text-right text-faint">No participation</td>}
            </tr>) })}</tbody></table></div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Sec title="Problem outcomes" sub="Each cell is one problem in a lab" right={<HeatLegend lo="Not solved" hi="First try" />}>
          <Heatmap rows={mine.map((r) => short(r.title))} cols={Array.from({ length: maxP }, (_, i) => `P${i + 1}`)} rowWidth={70} cellW={72} accent="var(--ok)" cell={(row, col) => {
            const r = mine.find((x) => short(x.title) === row)!, p = r.problems[Number(col.slice(1)) - 1]
            if (!r.attended) return { v: null, tip: `${row}: absent` }
            if (!p) return { v: null, tip: `${row}: no ${col}` }
            const v = p.solved ? (p.firstTry ? 100 : 62) : p.attempted ? 18 : 0
            return { v: p.attempted || p.solved ? v : null, label: p.solved ? (p.firstTry ? '1st' : `${p.subs}×`) : '✕', tip: `${p.title}: ${p.solved ? (p.firstTry ? 'solved on the first attempt' : `solved after ${p.subs} submissions`) : p.attempted ? `not solved after ${p.subs} submission${p.subs === 1 ? '' : 's'}` : 'not attempted'}` }
          }} />
        </Sec>
        <ChartCard title="Rank over time" sub="Class rank after each assessment (lower is better)" height={230}>
          <Lines data={rankData} lines={[{ key: 'Rank', label: 'Class rank' }]} reversed domain={[1, rk ? Math.max(rk.of, 2) : 'auto']} fmt={(v) => `#${v}`} />
        </ChartCard>
      </div>
    </div>
  )
}

const PAGE = 12
function Submissions({ rows, mine }: Common & { rows: Submission[] }) {
  const [lab, setLab] = useState('All'), [status, setStatus] = useState('All'), [page, setPage] = useState(0)
  const labs = [...new Set(rows.map((r) => r.lab))]
  const f = rows.filter((r) => (lab === 'All' || r.lab === lab) && (status === 'All' || r.status === status))
  const pages = Math.max(1, Math.ceil(f.length / PAGE)), cur = Math.min(page, pages - 1)
  const acc = rows.filter((r) => r.status === 'Accepted').length
  const first = mine.flatMap((r) => r.problems).filter((p) => p.solved && p.firstTry).length
  const byLab = labs.slice().reverse().map((l) => ({ x: l, Accepted: rows.filter((r) => r.lab === l && r.status === 'Accepted').length, 'Wrong answer': rows.filter((r) => r.lab === l && r.status === 'Wrong answer').length, 'Compile error': rows.filter((r) => r.lab === l && r.status === 'Compile error').length, 'Runtime error': rows.filter((r) => r.lab === l && r.status === 'Runtime error').length, 'Time limit': rows.filter((r) => r.lab === l && r.status === 'Time limit').length }))
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4"><StatCard label="Submissions" value={rows.length} /><StatCard label="Accepted" value={acc} sub={`${rows.length ? Math.round((acc / rows.length) * 100) : 0}% of submissions`} tone="ok" /><StatCard label="Solved first try" value={first} sub="problems accepted on attempt 1" /><StatCard label="Avg attempts" value={agg(mine).attempts.toFixed(1)} sub="per attempted problem" /></section>
      <ChartCard title="Outcomes by lab" sub="Every submission, grouped by result" height={230} legend={[{ label: 'Accepted', color: 'var(--ok)' }, { label: 'Wrong answer', color: 'var(--err)' }, { label: 'Compile error', color: 'var(--warn)' }, { label: 'Runtime error', color: 'var(--ai)' }, { label: 'Time limit', color: 'var(--c-slate)' }]}>
        <Bars data={byLab} stacked bars={[{ key: 'Accepted', label: 'Accepted', color: 'var(--ok)' }, { key: 'Wrong answer', label: 'Wrong answer', color: 'var(--err)' }, { key: 'Compile error', label: 'Compile error', color: 'var(--warn)' }, { key: 'Runtime error', label: 'Runtime error', color: 'var(--ai)' }, { key: 'Time limit', label: 'Time limit', color: 'var(--c-slate)' }]} />
      </ChartCard>
      <Card pad="p-0" className="overflow-hidden" aria-label="Submission history">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3"><Filter label="Lab" value={lab} onChange={(v) => { setLab(v); setPage(0) }} options={opts('All', labs)} width={150} /><Filter label="Result" value={status} onChange={(v) => { setStatus(v); setPage(0) }} options={opts('All', ['Accepted', 'Wrong answer', 'Compile error', 'Runtime error', 'Time limit'])} width={190} /><span className="num ml-auto text-[12px] text-muted">{f.length} submissions</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-[13px]">
          <thead><tr className="border-b border-line bg-sunken/60 text-left">{['When', 'Lab', 'Problem', 'Attempt', 'Result', 'Tests', 'Runtime'].map((h, i) => <th key={h} scope="col" className={cn('eyebrow px-3 py-2.5 font-medium', i === 0 && 'pl-4', i >= 5 && 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>{f.slice(cur * PAGE, cur * PAGE + PAGE).map((r) => <tr key={r.id} className="border-b border-line last:border-0 hover:bg-hover/60"><td className="num whitespace-nowrap py-2.5 pl-4 pr-3 text-muted">{fmtDate(r.at.slice(0, 10))} · {r.at.slice(11)}</td><td className="px-3 text-ink2">{r.lab}</td><td className="px-3"><span className="font-medium">{r.problem}</span> <Badge tone={diffTone(r.diff)} className="ml-1">{r.diff}</Badge></td><td className="num px-3 text-muted">#{r.n}</td><td className="px-3"><Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge></td><td className="num px-3 text-right text-ink2">{r.status === 'Compile error' ? <span className="text-faint">not run</span> : <>{r.passed}<span className="text-faint">/{r.tests}</span></>}</td><td className="num px-3 text-right text-muted">{r.runtime ? `${r.runtime} ms` : '–'}</td></tr>)}</tbody></table>
          {f.length === 0 && <p className="px-5 py-10 text-center text-[13px] text-muted">No submissions match these filters.</p>}</div>
        {f.length > PAGE && <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[12.5px] text-muted"><span className="num">{cur * PAGE + 1}–{Math.min(f.length, cur * PAGE + PAGE)} of {f.length}</span><div className="flex items-center gap-1"><Button size="sm" v="ghost" icon={<ChevronLeft size={14} />} aria-label="Previous page" disabled={cur === 0} onClick={() => setPage(cur - 1)} /><span className="num px-1">Page {cur + 1} of {pages}</span><Button size="sm" v="ghost" icon={<ChevronRight size={14} />} aria-label="Next page" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} /></div></div>}
      </Card>
    </div>
  )
}

const TIPS: Record<string, string> = { Readability: 'Break long methods into smaller steps and keep one idea per line.', Naming: 'Prefer descriptive names over single letters for anything that lives longer than a loop.', Structure: 'Extract repeated logic into helper methods so each method has one job.', Efficiency: 'Check the time complexity against the constraints before submitting.', 'Edge cases': 'Test empty input, a single element and the largest allowed input.', Documentation: 'Add a short comment above non-obvious logic explaining why, not what.' }
function Quality({ sid, mine, peers, a, c, clsSeries }: Common & { sid: string; peers: LabRecord[]; a: ReturnType<typeof agg>; c: ReturnType<typeof agg>; clsSeries: Map<string, ReturnType<typeof agg>> }) {
  const me = useMemo(() => qualityBreakdown(sid, mine), [sid, mine]), cl = useMemo(() => qualityBreakdown('class', peers), [peers])
  const trend = mine.filter((r) => r.attended).map((r) => ({ x: short(r.title), You: agg([r]).quality || null, 'Class average': clsSeries.get(r.key)?.quality ?? null }))
  const probs = mine.flatMap((r) => r.problems.filter((p) => p.quality !== null).map((p) => ({ title: p.title, lab: short(r.title), q: Math.round(p.quality as number) })))
  const sorted = probs.slice().sort((x, y) => y.q - x.q)
  const weakest = me.slice().sort((x, y) => x.value - y.value)[0]
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4"><StatCard label="Average quality" value={Math.round(a.quality)} unit="/ 100" sub={delta(a.quality, c.quality)} /><StatCard label="Best problem" value={sorted[0]?.q ?? '–'} sub={sorted[0]?.title} /><StatCard label="Lowest problem" value={sorted.length ? sorted[sorted.length - 1].q : '–'} sub={sorted.length ? sorted[sorted.length - 1].title : undefined} /><StatCard label="Scored solutions" value={probs.length} sub="accepted solutions only" /></section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Sec title="Quality breakdown" sub="Score per criterion. The dark tick is the class average."><HBars labelWidth={110} rows={me.map((m, i) => ({ label: m.criterion, value: m.value, marker: cl[i].value, color: m.value >= cl[i].value ? 'var(--brand)' : 'var(--warn)' }))} /></Sec>
        <ChartCard title="Quality over time" sub="Average quality of accepted solutions per lab" legend={[{ label: 'You', color: SERIES[0] }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]} height={220}>
          <Lines data={trend} lines={[{ key: 'You', label: 'You', color: SERIES[0] }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} domain={[40, 100]} gaps />
        </ChartCard>
      </div>
      <Sec title="Suggested focus" sub="Based on the lowest-scoring criterion">
        {weakest && <div className="flex items-start gap-3 rounded-lg border border-line bg-sunken/50 px-4 py-3 text-[13px]"><Badge tone="warn">{weakest.criterion}</Badge><p className="text-ink2">{weakest.value}/100, {Math.round(cl[me.indexOf(weakest)].value - weakest.value) > 0 ? `${Math.round(cl[me.indexOf(weakest)].value - weakest.value)} below` : 'in line with'} the class. {TIPS[weakest.criterion]}</p></div>}
        <p className="mt-3 text-[12px] leading-relaxed text-faint">Quality is a prototype composite of the six criteria above, applied to accepted solutions. Criterion scores are estimates for guidance and are not part of a student’s marks unless the problem enables quality weighting.</p>
      </Sec>
      <Sec title="Solutions by quality"><ul className="divide-y divide-line">{sorted.slice(0, 8).map((p, i) => <li key={i} className="flex items-center gap-3 py-2 text-[13px]"><span className="min-w-0 flex-1 truncate"><span className="font-medium">{p.title}</span> <span className="text-faint">· {p.lab}</span></span><div className="h-1.5 w-28 overflow-hidden rounded-full bg-sunken"><div className={cn('h-full rounded-full', p.q >= 75 ? 'bg-ok' : p.q >= 60 ? 'bg-brand' : 'bg-warn')} style={{ width: `${p.q}%` }} /></div><span className="num w-8 text-right font-medium">{p.q}</span></li>)}</ul></Sec>
    </div>
  )
}

function AiTab({ hist, mine, peers, a, c }: Common & { hist: AiRequest[]; peers: LabRecord[]; a: ReturnType<typeof agg>; c: ReturnType<typeof agg> }) {
  const byLab = mine.filter((r) => r.attended).map((r) => ({ x: short(r.title), Requests: r.problems.reduce((s, p) => s + p.ai, 0) }))
  const dm = byDifficulty(mine), dc = byDifficulty(peers)
  const limit = mine.flatMap((r) => r.problems).filter((p) => p.ai >= 3).length
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-card border border-line bg-sunken/50 px-4 py-3 text-[12.5px] leading-relaxed text-muted"><Info size={15} className="mt-0.5 shrink-0 text-faint" /><span>This shows requests made through LabCode’s built-in assistant only. It cannot see help from outside tools and is not evidence of misconduct. Using the assistant within a session’s allowance is permitted.</span></div>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4"><StatCard label="Recorded requests" value={a.ai} tone="ai" /><StatCard label="Problems with a request" value={Math.round(a.aiRate)} unit="%" tone="ai" sub={delta(a.aiRate, c.aiRate)} /><StatCard label="Class rate" value={Math.round(c.aiRate)} unit="%" sub="same measure, same assessments" /><StatCard label="Problems at the limit" value={limit} sub="used every allowed request" /></section>
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Requests per lab" sub="Recorded assistant requests" height={220}><Bars data={byLab} bars={[{ key: 'Requests', label: 'Requests', color: 'var(--ai)' }]} /></ChartCard>
        <Sec title="By problem difficulty" sub="Share of attempted problems with a recorded request"><HBars labelWidth={110} rows={DIFFS.filter((d) => dm[d].attempted > 0).map((d) => ({ label: d, sub: `${dm[d].aiP} of ${dm[d].attempted} problems`, value: Math.round((dm[d].aiP / dm[d].attempted) * 100), marker: dc[d].attempted ? Math.round((dc[d].aiP / dc[d].attempted) * 100) : undefined, color: 'var(--ai)' }))} /></Sec>
      </div>
      <Sec title="Request history" sub={`${hist.length} recorded request${hist.length === 1 ? '' : 's'}, newest first`}>
        {hist.length === 0 ? <p className="text-[13px] text-muted">No assistant requests recorded.</p> : <ul className="divide-y divide-line">{hist.slice(0, 14).map((h) => <li key={h.id} className="py-3"><div className="flex flex-wrap items-center gap-2 text-[12.5px]"><Sparkles size={12} className="text-ai" /><span className="font-medium text-ai">{h.type}</span><span className="text-ink2">{h.problem}</span><Badge tone={diffTone(h.diff)}>{h.diff}</Badge><span className="num ml-auto text-faint">{h.lab} · {fmtDate(h.at.slice(0, 10))} {h.at.slice(11)}</span></div><p className="mt-1 text-[12.5px] italic text-muted">“{h.prompt}”</p></li>)}</ul>}
        {hist.length > 14 && <p className="mt-3 text-[12px] text-faint">Showing the latest 14 of {hist.length}.</p>}
      </Sec>
    </div>
  )
}
