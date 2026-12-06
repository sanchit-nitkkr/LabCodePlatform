'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, Brain, CalendarDays, CheckCircle2, Clock, Flag, FlaskConical, Layers, LogIn, Plus, Radio, Sparkles, Users, XCircle, GraduationCap } from 'lucide-react'
import { seriesFor, type Metric } from '@/lib/dashboard-trends'
import type { ActivityItem, ActivityKind, CompletedSessionItem, DashboardOverview, HardProblem, PulseState, PulseTile, SupportStudent, TrendLab, UpcomingSessionItem } from '@/services/dashboard/types'
import { toMin } from '@/lib/session-validation'
import { fmtDay } from '@/lib/session-types'
import { type Session } from '@/services/sessions/types'
import { fmtIn, useApp, useCountdown } from '@/lib/store'
import { Avatar, Badge, Button, Card, Delta, Dropdown, LiveDot, Page, ProgressBar, SectionHead, Segmented, Skeleton, Sparkline, Tip, cn, diffTone, type Tone } from '@/components/ui'

const METRICS: { value: Metric; label: string; name: string }[] = [{ value: 'score', label: 'Score', name: 'Average score' }, { value: 'accuracy', label: 'Accuracy', name: 'First-attempt accuracy' }, { value: 'completion', label: 'Completion', name: 'Completion rate' }]
const r1 = (n: number) => Math.round(n * 10) / 10

/* ───────── Live session console ───────── */
const PULSE_STYLE: Record<PulseState, { c: string; l: string }> = {
  solved: { c: 'bg-ok', l: 'Solved ≥ 1' }, attempting: { c: 'bg-warn', l: 'Attempting' }, struggling: { c: 'bg-err', l: 'Struggling' },
  idle: { c: 'bg-transparent ring-1 ring-inset ring-line2', l: 'Online, idle' }, offline: { c: 'bg-sunken ring-1 ring-inset ring-line', l: 'Offline' },
}
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
function LiveSession({ s, pulse }: { s: Session; pulse: PulseTile[] }) {
  const { nav } = useApp()
  const t = s.telemetry ?? { online: 0, submissions: 0, awaitingReview: 0, completion: 0, remainingSec: s.durationMin * 60 }
  const total = Math.max(1, s.durationMin * 60)
  const c = useCountdown(t.remainingSec)
  const elapsed = ((total - c.s) / total) * 100
  const enrolled = s.participantIds.length
  const start = toMin(s.startTime) ?? 0
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => hhmm(start + Math.round(f * s.durationMin)))
  const tiles = pulse
  const counts = useMemo(() => tiles.reduce((a, p) => ({ ...a, [p.s]: (a[p.s] ?? 0) + 1 }), {} as Record<PulseState, number>), [tiles])
  const stats = [
    { l: 'Online', v: t.online, u: `/ ${enrolled}`, bar: enrolled ? (t.online / enrolled) * 100 : 0, tone: 'ok' as const },
    { l: 'Submissions', v: t.submissions, u: `+${Math.round(t.submissions * 0.06)} in 5m`, bar: null },
    { l: 'Completion', v: t.completion, u: '%', bar: t.completion, tone: 'brand' as const },
    { l: 'Awaiting review', v: t.awaitingReview, u: 'flagged', bar: null, warn: true },
  ]
  return (
    <Card pad="p-0" className="overflow-hidden" aria-labelledby="live-title">
      <div className="grid lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-oksoft px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-ok"><LiveDot />Live</span>
            <span className="eyebrow">{s.id} · started {s.startTime}</span>
          </div>
          <h2 id="live-title" className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em]">{s.title}</h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5"><FlaskConical size={13} className="text-faint" />{s.subject}</span>
            <span className="inline-flex items-center gap-1.5"><GraduationCap size={13} className="text-faint" />{s.branch} · {s.semester}</span>
            <span className="inline-flex items-center gap-1.5"><Users size={13} className="text-faint" />Group {s.group}</span>
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-y-5 sm:grid-cols-4 sm:divide-x sm:divide-line">
            {stats.map((x, k) => (
              <div key={x.l} className={cn('sm:px-5', k === 0 && 'sm:pl-0')}>
                <dt className="text-[12px] text-muted">{x.l}</dt>
                <dd className="mt-1 flex items-baseline gap-1.5"><span className={cn('num text-[26px] font-semibold leading-none tracking-[-0.02em]', x.warn && 'text-warn')}>{x.v}</span><span className="num text-[12px] text-muted">{x.u}</span></dd>
                {x.bar !== null && <ProgressBar value={x.bar} tone={x.tone} className="mt-2.5 max-w-[120px]" />}
                {x.l === 'Awaiting review' && <Link href="/monitoring" className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-brandink hover:underline">Open queue<ArrowRight size={11} /></Link>}
                {x.l === 'Submissions' && <div className="mt-2 text-[12px] text-muted">{s.problems.length} problems assigned</div>}
              </div>))}
          </dl>

          <div className="mt-6 border-t border-line pt-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2"><span className="eyebrow">Classroom pulse · {enrolled} students</span>
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">{(Object.keys(PULSE_STYLE) as PulseState[]).map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-[3px]', PULSE_STYLE[k].c)} />{PULSE_STYLE[k].l}<span className="num text-faint">{counts[k] ?? 0}</span></li>)}<li className="flex items-center gap-1.5"><Flag size={10} className="text-ai" />Review</li></ul></div>
            <ul className="flex flex-wrap gap-1" aria-label="Student progress tiles">
              {tiles.map((p, i) => (
                <li key={i}><Tip text={`${p.name} · ${PULSE_STYLE[p.s].l}${p.review ? ' · needs review' : ''}`}>
                  <span className={cn('relative block size-5 rounded-[5px] transition-transform duration-150 hover:scale-125', PULSE_STYLE[p.s].c)} aria-label={`${p.name}: ${PULSE_STYLE[p.s].l}`}>{p.review && <span className="absolute -right-[3px] -top-[3px] size-2 rounded-full bg-ai ring-2 ring-surface" />}</span></Tip></li>))}
            </ul>
          </div>
        </div>

        <div className="dotgrid flex flex-col justify-between gap-6 border-t border-line bg-sunken/60 p-6 lg:border-l lg:border-t-0">
          <div>
            <div className="eyebrow">Time remaining</div>
            <div className="num mt-2 font-mono text-[44px] font-medium leading-none tracking-[-0.04em]" role="timer" aria-label={`${c.h} hours ${c.m} minutes ${c.sec} seconds remaining`}>{c.h}<span className="text-faint">:</span>{c.m}<span className="text-faint">:</span><span className="text-muted">{c.sec}</span></div>
            <div className="relative mt-5">
              <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: elapsed + '%' }} /></div>
              <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-faint">{ticks.map((x, i) => <span key={i}>{x}</span>)}</div>
            </div>
          </div>
          <div className="space-y-2">
            <Button v="primary" className="h-9 w-full text-[13px]" icon={<Radio size={14} />} onClick={() => nav('/monitoring')}>Monitor session</Button>
            <div className="flex gap-2"><Button className="flex-1" onClick={() => nav('/sessions/' + s.id)}>Details</Button><Button className="flex-1" onClick={() => nav('/monitoring')}>Review queue</Button></div>
          </div>
        </div>
      </div>
    </Card>
  )
}

function NoLive({ next }: { next?: UpcomingSessionItem }) {
  const { nav } = useApp()
  return (
    <Card pad="p-8" className="dotgrid text-center">
      <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-xl border border-line bg-surface text-muted"><Radio size={18} /></div>
      <h2 className="text-[16px] font-semibold tracking-[-0.01em]">No lab session is running</h2>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-muted">{next ? `Next up: ${next.title} for ${next.group}, ${next.day === 'Today' ? 'today' : next.day} at ${next.start}.` : 'Schedule a session to see live progress here.'}</p>
      <div className="mt-4 flex justify-center gap-2"><Button v="primary" onClick={() => nav('/sessions/new')} icon={<FlaskConical size={14} />}>Create lab session</Button>{next && <Button onClick={() => nav('/sessions/' + next.id)}>View next session</Button>}</div>
    </Card>
  )
}

/* ───────── Metrics rail ───────── */
function MetricsRail({ s }: { s: ReturnType<typeof seriesFor> }) {
  const last = (a: number[]) => a[a.length - 1], prev = (a: number[]) => a[a.length - 2]
  const items = [
    { l: 'Enrolled students', v: String(s.enrolled), u: '', d: 2, ds: '', hint: 'Active students in the selected groups', data: [52, 54, 58, 58, 60, s.enrolled], color: 'var(--brand)' },
    { l: 'Avg attendance', v: String(Math.round(last(s.avg.attendance))), u: '%', d: r1(last(s.avg.attendance) - prev(s.avg.attendance)), ds: '', hint: 'Students who joined ÷ enrolled, per lab', data: s.avg.attendance, color: 'var(--ok)' },
    { l: 'Avg performance', v: String(Math.round(last(s.avg.score))), u: '%', d: r1(last(s.avg.score) - prev(s.avg.score)), ds: '', hint: 'Marks obtained ÷ total marks', data: s.avg.score, color: 'var(--brand)' },
    { l: 'Completion rate', v: String(Math.round(last(s.avg.completion))), u: '%', d: r1(last(s.avg.completion) - prev(s.avg.completion)), ds: '', hint: 'Problems accepted ÷ problems assigned', data: s.avg.completion, color: 'var(--brand)' },
    { l: 'First-attempt accuracy', v: String(Math.round(last(s.avg.accuracy))), u: '%', d: r1(last(s.avg.accuracy) - prev(s.avg.accuracy)), ds: '', hint: 'Problems accepted on the first submission', data: s.avg.accuracy, color: 'var(--brand)' },
    { l: 'Recorded AI assistance', v: String(Math.round(last(s.avg.ai))), u: '%', d: r1(last(s.avg.ai) - prev(s.avg.ai)), ds: '', invert: true, hint: 'Submissions with an in-platform AI request. External tools cannot be detected.', data: s.avg.ai, color: 'var(--ai)' },
  ]
  return (
    <section aria-label="Key metrics" className="overflow-hidden rounded-card border border-line bg-line shadow-[0_1px_2px_rgb(16_24_40/.03)]">
      <div className="grid grid-cols-2 gap-px md:grid-cols-3 xl:grid-cols-6">
        {items.map((m) => (
          <div key={m.l} className="group flex flex-col justify-between bg-surface px-4 pb-0 pt-4 transition-colors hover:bg-hover/40">
            <div className="flex items-center gap-1.5 text-[12px] text-muted"><span className="truncate">{m.l}</span></div>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="num text-[28px] font-semibold leading-none tracking-[-0.03em]">{m.v}<span className="ml-px text-[15px] font-medium text-muted">{m.u}</span></span>
              <Tip text={m.hint}><Delta v={m.d} invert={m.invert} /></Tip>
            </div>
            <div className="-mx-4 mt-3"><Sparkline data={m.data} color={m.color} height={34} /></div>
          </div>))}
      </div>
    </section>
  )
}

/* ───────── Performance chart ───────── */
function PerfTip({ active, payload, label, labs }: any) {
  if (!active || !payload?.length) return null
  const lab = labs.find((l: TrendLab) => l.short === label)
  const avg = payload.find((p: any) => p.dataKey === 'avg')
  const i = labs.findIndex((l: TrendLab) => l.short === label)
  return (
    <div className="min-w-[190px] rounded-xl border border-line bg-surface p-3 text-[12px]" style={{ boxShadow: 'var(--pop-shadow)' }}>
      <div className="eyebrow">{label}</div><div className="mb-2 mt-0.5 text-[13px] font-semibold">{lab?.name}</div>
      {payload.map((p: any) => <div key={p.dataKey} className="flex items-center gap-2 py-0.5 text-muted"><span className="h-0.5 w-3 rounded" style={{ background: p.stroke }} />{p.name}<b className="num ml-auto pl-4 font-semibold text-ink">{p.value}%</b></div>)}
      {avg && i > 0 && <div className="mt-2 border-t border-line pt-2 text-[11px] text-faint">vs previous lab <span className={cn('num font-medium', avg.payload.delta >= 0 ? 'text-ok' : 'text-err')}>{avg.payload.delta >= 0 ? '+' : ''}{avg.payload.delta}</span></div>}
    </div>
  )
}
function Performance({ s, labs }: { s: ReturnType<typeof seriesFor>; labs: TrendLab[] }) {
  const [metric, setMetric] = useState<Metric>('score')
  const [show, setShow] = useState({ G1: true, G2: true })
  const by = s.byGroup(metric), avg = s.avg[metric]
  const data = labs.map((l, i) => ({ lab: l.short, avg: avg[i], G1: by.G1[i], G2: by.G2[i], delta: i ? r1(avg[i] - avg[i - 1]) : 0 }))
  const cur = avg[avg.length - 1], d = r1(cur - avg[avg.length - 2])
  const all = [...avg, ...by.G1, ...by.G2, 70]
  const lo = Math.max(0, Math.floor((Math.min(...all) - 4) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(...all) + 4) / 10) * 10)
  const ticks = Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10)
  const m = METRICS.find((x) => x.value === metric)!
  return (
    <Card className="flex flex-col">
      <SectionHead eyebrow="Data Structures Lab · L01–L06" title="Class performance" right={<Segmented label="Metric" options={METRICS} value={metric} onChange={setMetric} />} />
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><div className="text-[12px] text-muted">{m.name}, latest lab</div><div className="mt-1 flex items-center gap-2.5"><span className="num text-[34px] font-semibold leading-none tracking-[-0.03em]">{cur}<span className="text-[18px] text-muted">%</span></span><Delta v={d} suffix=" pts" /></div></div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Series">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-brandsoft px-2 py-1 text-[11.5px] font-medium text-brandink"><span className="h-0.5 w-3 rounded bg-brand" />Class average</span>
          {(['G1', 'G2'] as const).map((g) => <button key={g} aria-pressed={show[g]} onClick={() => setShow({ ...show, [g]: !show[g] })} className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11.5px] font-medium transition-colors', show[g] ? 'border-line text-ink2' : 'border-transparent text-faint line-through')}><span className="h-0 w-3 border-t-2 border-dashed" style={{ borderColor: g === 'G1' ? 'var(--c-teal)' : 'var(--c-slate)' }} />Group {g}</button>)}
        </div>
      </div>
      <div className="h-[252px] min-h-0 flex-1" role="img" aria-label={`${m.name} across labs 1 to 6, latest ${cur} percent`}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 4" />
            <XAxis dataKey="lab" tickLine={false} axisLine={false} tickMargin={10} tick={{ fontSize: 11, fill: 'var(--faint)', fontFamily: 'var(--font-mono)' }} />
            <YAxis domain={[lo, hi]} ticks={ticks} tickLine={false} axisLine={false} tickFormatter={(v) => v + '%'} tick={{ fontSize: 11, fill: 'var(--faint)', fontFamily: 'var(--font-mono)' }} />
            <Tooltip content={<PerfTip labs={labs} />} cursor={{ stroke: 'var(--line-2)', strokeDasharray: '3 3' }} />
            <ReferenceLine y={70} stroke="var(--ok)" strokeDasharray="4 4" strokeOpacity={0.5} label={{ value: 'Target 70%', position: 'insideTopLeft', fontSize: 10, fill: 'var(--ok)', fontFamily: 'var(--font-mono)' }} />
            {show.G1 && <Line dataKey="G1" name="Group G1" type="monotone" stroke="var(--c-teal)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} activeDot={{ r: 3.5 }} />}
            {show.G2 && <Line dataKey="G2" name="Group G2" type="monotone" stroke="var(--c-slate)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} activeDot={{ r: 3.5 }} />}
            <Line dataKey="avg" name="Class average" type="monotone" stroke="var(--brand)" strokeWidth={2.5} dot={{ r: 3, fill: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 5, strokeWidth: 2, fill: 'var(--surface)' }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 flex items-start gap-2 rounded-lg bg-sunken px-3 py-2 text-[12.5px] text-ink2"><Sparkles size={14} className="mt-0.5 shrink-0 text-brandink" />Group G1 leads G2 by {r1(s.g1[5] - s.g2[5])} pts after Lab 06. Both groups are still below the 70% target, with the largest gap in first-attempt accuracy.</p>
    </Card>
  )
}

/* ───────── Upcoming ───────── */
function UpcomingLabs({ items }: { items: UpcomingSessionItem[] }) {
  const { nav } = useApp()
  return (
    <Card className="flex flex-col">
      <SectionHead eyebrow="Schedule" title="Upcoming labs" right={<Button v="ghost" size="sm" onClick={() => nav('/sessions')}>All<ArrowRight size={12} /></Button>} />
      <ol className="-mx-2 flex-1 space-y-0.5">
        {items.length === 0 && <li className="px-2 py-8 text-center text-[13px] text-muted">Nothing scheduled. Create a lab session to get started.</li>}
        {items.map((u, i) => (
          <li key={u.id}>
            <button onClick={() => nav('/sessions/' + u.id)} className="group grid w-full grid-cols-[44px_1fr_auto] items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-hover">
              <span className={cn('flex flex-col items-center rounded-lg border py-1 leading-none', i === 0 ? 'border-brandline bg-brandsoft text-brandink' : 'border-line bg-sunken text-muted')}><span className="font-mono text-[9.5px] uppercase tracking-wider">{fmtDay(u.date, { month: 'short' })}</span><span className="num mt-1 text-[17px] font-semibold text-ink">{fmtDay(u.date, { day: 'numeric' })}</span></span>
              <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{u.title}</span>
                <span className="mt-0.5 block text-[12px] text-muted"><span className="num font-mono text-[11.5px]">{u.start}–{u.end}</span> · MCA · <b className="font-medium text-ink2">{u.group}</b></span>
                <span className="mt-1.5 flex flex-wrap gap-1">{u.problems.slice(0, 3).map((p) => <span key={p} className="rounded border border-line bg-surface px-1.5 py-px text-[10.5px] text-muted">{p}</span>)}{u.problems.length > 3 && <span className="px-1 text-[10.5px] text-faint">+{u.problems.length - 3}</span>}</span></span>
              <Badge tone={i === 0 ? 'brand' : 'neutral'} mono className="mt-0.5">{i === 0 ? 'in ' + fmtIn(u.inSec) : u.day}</Badge>
            </button>
          </li>))}
      </ol>
    </Card>
  )
}

/* ───────── Recently completed ───────── */
function CompletedLabs({ items }: { items: CompletedSessionItem[] }) {
  const { nav } = useApp()
  const cols = 'grid-cols-[minmax(0,1.6fr)_44px_minmax(0,1fr)_56px_56px]'
  return (
    <Card pad="p-0" className="overflow-hidden">
      <div className="p-5 pb-3"><SectionHead className="mb-0" eyebrow="History" title="Recently completed labs" right={<Button v="ghost" size="sm" onClick={() => nav('/sessions')}>All sessions<ArrowRight size={12} /></Button>} /></div>
      <div role="table" aria-label="Recently completed labs">
        <div role="row" className={cn('grid items-center gap-3 border-y border-line bg-sunken/60 px-5 py-2 eyebrow', cols)}><span role="columnheader">Lab</span><span role="columnheader">Grp</span><span role="columnheader">Avg score</span><span role="columnheader" className="text-right">Attend.</span><span role="columnheader" className="text-right">Done</span></div>
        {items.length === 0 && <p className="px-5 py-8 text-center text-[13px] text-muted">No completed labs yet.</p>}
        {items.map((c) => (
          <button key={c.id} role="row" onClick={() => nav('/sessions/' + c.id)} className={cn('grid w-full items-center gap-3 border-b border-line px-5 py-3 text-left transition-colors last:border-0 hover:bg-hover/60', cols)}>
            <span role="cell" className="min-w-0"><span className="block truncate text-[13px] font-medium">{c.title}</span><span className="font-mono text-[11px] text-faint">{c.id} · {fmtDay(c.date)} · {c.submissions} submissions</span></span>
            <span role="cell"><Badge mono>{c.group}</Badge></span>
            <span role="cell" className="flex items-center gap-2.5"><span className="num w-9 text-[13px] font-semibold">{c.score}%</span><ProgressBar value={c.score} tone={c.score >= 70 ? 'ok' : 'brand'} className="max-w-[88px]" /></span>
            <span role="cell" className="num text-right text-[13px] text-ink2">{c.attendance}%</span><span role="cell" className="num text-right text-[13px] text-ink2">{c.completion}%</span>
          </button>))}
      </div>
    </Card>
  )
}

/* ───────── Challenging problems ───────── */
function HardProblems({ problems }: { problems: HardProblem[] }) {
  const { nav } = useApp()
  return (
    <Card>
      <SectionHead eyebrow="Lowest acceptance" title="Most challenging problems" right={<Button v="ghost" size="sm" onClick={() => nav('/problems')}>Library<ArrowRight size={12} /></Button>} />
      <ol className="space-y-4">
        {problems.map((p, i) => (
          <li key={p.id} className="grid grid-cols-[22px_1fr] gap-2">
            <span className="num pt-0.5 font-mono text-[11px] text-faint">{String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2"><span className="truncate text-[13px] font-medium">{p.title}</span><span className="num text-[13px] font-semibold">{p.acc}%</span></div>
              <ProgressBar value={p.acc} tone={p.acc < 40 ? 'err' : p.acc < 50 ? 'warn' : 'brand'} className="mt-1.5" h={5} />
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted"><span className="font-mono text-[10.5px] text-faint">{p.id}</span><Badge tone={diffTone(p.diff)}>{p.diff}</Badge><span className="num">{p.attempts} attempts</span><span className="text-faint">·</span><span className="truncate">{p.fail}</span></div>
            </div>
          </li>))}
      </ol>
    </Card>
  )
}

/* ───────── Students needing support ───────── */
function SupportList({ students }: { students: SupportStudent[] }) {
  const { nav, toast } = useApp()
  const tone: Record<string, string> = { err: 'var(--err)', warn: 'var(--warn)', ai: 'var(--ai)' }
  return (
    <Card pad="p-0" className="overflow-hidden">
      <div className="p-5 pb-3"><SectionHead className="mb-0" eyebrow="Based on score, attendance and activity" title="Students who may need support" right={<Badge tone="warn">{students.length} flagged</Badge>} /></div>
      <ul>
        {students.map((s) => (
          <li key={s.id} className="group flex items-center gap-3 border-t border-line px-5 py-2.5 transition-colors hover:bg-hover/60">
            <Avatar name={s.name} color={s.color} size={30} />
            <button onClick={() => nav('/students')} className="min-w-0 flex-1 text-left"><span className="flex items-center gap-2"><span className="truncate text-[13px] font-medium">{s.name}</span><Badge mono>{s.group}</Badge></span><span className="block truncate text-[12px] text-muted">{s.reason}</span></button>
            <div className="hidden w-16 sm:block"><Sparkline data={s.trend} color={tone[s.tone]} height={22} dot={false} /></div>
            <span className="num w-14 text-right text-[13px] font-semibold" style={{ color: tone[s.tone] }}>{s.metric}</span>
            <Button size="sm" className="opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100" onClick={() => toast(`Check-in note drafted for ${s.name.split(' ')[0]}`)}>Reach out</Button>
          </li>))}
      </ul>
      <p className="border-t border-line px-5 py-2.5 text-[11.5px] text-faint">Signals support teacher follow-up only. They are not grades or judgements about a student.</p>
    </Card>
  )
}

/* ───────── Activity ───────── */
const ACT: Record<ActivityKind, { i: typeof CheckCircle2; c: string }> = {
  accepted: { i: CheckCircle2, c: 'bg-oksoft text-ok' }, review: { i: Flag, c: 'bg-warnsoft text-warn' }, ai: { i: Brain, c: 'bg-aisoft text-ai' },
  error: { i: XCircle, c: 'bg-errsoft text-err' }, join: { i: LogIn, c: 'bg-sunken text-muted' }, done: { i: Layers, c: 'bg-brandsoft text-brandink' },
}
function Activity({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <SectionHead eyebrow="Lab 07 · G1" title="Recent activity" right={<span className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-ok"><LiveDot />Streaming</span>} />
      <ol className="relative space-y-3.5 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-px before:bg-line">
        {items.map((a, i) => { const A = ACT[a.k]; return (
          <li key={i} className="relative flex items-start gap-3 text-[13px]">
            <span className={cn('relative z-10 flex size-[23px] shrink-0 items-center justify-center rounded-md ring-4 ring-surface', A.c)}><A.i size={12} strokeWidth={2.25} /></span>
            <p className="min-w-0 flex-1 leading-snug text-muted"><b className="font-medium text-ink">{a.who}</b> {a.what}{a.ref && <> <span className="rounded bg-sunken px-1 py-px font-mono text-[11.5px] text-ink2">{a.ref}</span></>}</p>
            <time className="num pt-0.5 font-mono text-[11px] text-faint">{a.t}</time>
          </li>) })}
      </ol>
    </Card>
  )
}

/* ───────── Page ───────── */
export function Overview({ data }: { data: DashboardOverview }) {
  const { live, upcoming, completed, pulse, trends, filters, supportList, hardProblems, activity } = data
  const { nav } = useApp()
  const [sem, setSem] = useState(filters.semesters[0]); const [group, setGroup] = useState(filters.groups[0]); const [subj, setSubj] = useState(filters.subjects[0])
  const loading = false
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => setNow(new Date()), [])
  const s = useMemo(() => seriesFor(trends, filters, group, sem, subj), [trends, filters, group, sem, subj])
  const hour = now?.getHours() ?? 12
  const date = now ? now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ' '
  if (loading) return <Page className="space-y-5"><Skeleton className="h-16 w-80" /><Skeleton className="h-[260px]" /><Skeleton className="h-[118px]" /><div className="grid grid-cols-3 gap-5"><Skeleton className="col-span-2 h-[420px]" /><Skeleton className="h-[420px]" /></div></Page>
  return (
    <Page className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <div className="eyebrow flex items-center gap-1.5"><CalendarDays size={12} />{date}</div>
          <h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, Priya</h1>
          <p className="mt-1.5 text-[13.5px] text-muted">{live ? <><span className="font-medium text-ink2">{live.title.split(' · ')[0]} is live for {live.group}</span> with {live.telemetry?.awaitingReview ?? 0} submissions awaiting review.</> : 'No lab is running right now.'}{upcoming[0] && <> {upcoming[0].title.split(' · ')[0]} · {upcoming[0].group} {upcoming[0].day === 'Today' ? `starts in ${fmtIn(upcoming[0].inSec)}` : `is on ${upcoming[0].day}`}.</>}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<Plus size={14} />} onClick={() => nav('/problems/new')}>Create problem</Button>
          <Button v="primary" icon={<FlaskConical size={14} />} onClick={() => nav('/sessions/new')}>Create lab session</Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-y border-line py-3" role="group" aria-label="Dashboard filters">
        <Dropdown label="Semester" value={sem} onChange={setSem} options={filters.semesters.map((v) => ({ value: v }))} width={190} />
        <Dropdown label="Group" value={group} onChange={setGroup} options={filters.groups.map((v) => ({ value: v }))} width={160} />
        <Dropdown label="Subject" value={subj} onChange={setSubj} options={filters.subjects.map((v) => ({ value: v }))} width={210} />
        <span className="ml-auto hidden items-center gap-1.5 text-[12px] text-faint md:flex"><Clock size={12} />Updated just now · prototype data</span>
      </div>

      {live ? <LiveSession s={live} pulse={pulse} /> : <NoLive next={upcoming[0]} />}
      <MetricsRail s={s} />
      <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_368px]"><Performance s={s} labs={trends.labs} /><UpcomingLabs items={upcoming} /></div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]"><CompletedLabs items={completed} /><HardProblems problems={hardProblems} /></div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]"><SupportList students={supportList} /><Activity items={activity} /></div>
    </Page>
  )
}
void AlertTriangle; void Tip
