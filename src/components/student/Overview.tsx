'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Award, BookOpen, CalendarDays, Check, Clock, Code2, FlaskConical, Lightbulb, Radio, Sparkles, TrendingUp, X } from 'lucide-react'
import { agg, byDifficulty, short, topicStats, DIFFS } from '@/lib/analytics'
import { studentInsights, unassisted, weeklyTotals } from '@/lib/student-analytics'
import { useApp, useCountdown } from '@/lib/store'
import { fmtDate } from '../analytics-bits'
import { Bars, ChartCard, HBars, Lines, Move, Panel, SERIES } from '../charts'
import { CELLS } from '../monitor-bits'
import { Badge, Button, Card, LiveDot, Page, ProgressBar, Sparkline, cn } from '../ui'
import { ActivityHeatmap, Dlt, Gauge, Ring, Tile, fmtCountdown } from './bits'
import { useStudent, type LiveBundle } from './StudentProvider'
import type { StudentActivityResponse, StudentAiRequestsResponse, StudentCodeQualityResponse, StudentSession } from '@/services/students/types'

const Meta = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => <span className="inline-flex items-center gap-1.5">{icon}{children}</span>

function LiveHero({ live }: { live: LiveBundle }) {
  const { nav, toast } = useApp()
  const { upcoming } = useStudent()
  const s = live.s, total = Math.max(1, s.durationMin * 60)
  const c = useCountdown(s.telemetry?.remainingSec ?? total)
  const elapsed = Math.min(100, Math.max(0, ((total - c.s) / total) * 100)), P = live.problems.length
  const next = upcoming[0]
  return (
    <Card pad="p-0" className="overflow-hidden" aria-labelledby="hero-title">
      <div className="grid lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 p-6">
          <div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-md bg-oksoft px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-ok"><LiveDot />Live now</span><span className="eyebrow">{s.id} · started {s.startTime}</span></div>
          <h2 id="hero-title" className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.02em]">{s.title}</h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            <Meta icon={<FlaskConical size={13} className="text-faint" />}>{s.subject}</Meta><Meta icon={<CalendarDays size={13} className="text-faint" />}>Today</Meta><Meta icon={<Clock size={13} className="text-faint" />}><span className="num">{s.startTime}–{s.endTime}</span></Meta>
          </p>
          <div className="mt-6">
            <div className="mb-2 flex items-baseline justify-between"><span className="text-[13px] font-medium">{live.stats.solved} of {P} problems solved</span><span className="num text-[12px] text-muted">{live.earned} / {live.total} marks</span></div>
            <ul className="grid gap-2" style={{ gridTemplateColumns: `repeat(${P}, minmax(0, 1fr))` }} aria-label="Problem progress">
              {live.problems.map((p, i) => { const cell = live.stu.cells[i], m = CELLS[cell.st]; return (
                <li key={p.code} className={cn('rounded-lg border px-2.5 py-2', m.cls)} title={`${p.title}: ${m.label}`}><div className="flex items-center justify-between"><span className="text-[11px] font-semibold">P{i + 1}</span><span className="[&>svg]:size-[13px]">{m.icon}</span></div><div className="mt-1 truncate text-[11.5px] font-medium text-ink2">{p.title}</div><div className="num mt-0.5 text-[10.5px] opacity-80">{m.label}{cell.kinds.length + (cell.st === 'A' ? 1 : 0) > 0 && ` · ${cell.kinds.length + (cell.st === 'A' ? 1 : 0)} tries`}</div></li>) })}
            </ul>
          </div>
          {next && <div className="mt-5 flex flex-wrap items-center gap-x-2 border-t border-line pt-4 text-[12.5px] text-muted"><Badge tone="brand">Up next</Badge><span className="font-medium text-ink2">{next.title}</span><span>·</span><span>{fmtDate(next.date, { weekday: 'short', month: 'short', day: 'numeric' })}, {next.startTime}</span></div>}
        </div>
        <div className="dotgrid flex flex-col justify-between gap-6 border-t border-line bg-sunken/60 p-6 lg:border-l lg:border-t-0">
          <div>
            <div className="eyebrow">Time remaining</div>
            <div className="num mt-2 font-mono text-[42px] font-medium leading-none tracking-[-0.04em]" role="timer" aria-label={`${c.h} hours ${c.m} minutes ${c.sec} seconds remaining`}>{c.h}<span className="text-faint">:</span>{c.m}<span className="text-faint">:</span><span className="text-muted">{c.sec}</span></div>
            <div className="mt-4"><div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: elapsed + '%' }} /></div><div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-faint"><span>{s.startTime}</span><span>{s.endTime}</span></div></div>
          </div>
          <div className="space-y-2">
            <Button v="primary" className="h-9 w-full text-[13px]" icon={<Code2 size={14} />} onClick={() => toast('The code editor opens here in the full product. This prototype shows your progress.')}>Continue coding</Button>
            <Button className="w-full" onClick={() => nav(`/student/sessions/${s.id}`)}>Session details</Button>
          </div>
        </div>
      </div>
    </Card>
  )
}

function UpcomingHero({ s }: { s: StudentSession }) {
  const { nav, refresh } = useApp()
  const { mine, peers } = useStudent()
  const c = useCountdown(s.inSec), t = fmtCountdown(c.s)
  // When the scheduled time passes, the teacher still has to open the lab, so keep checking.
  useEffect(() => { if (c.s > 0) return; const i = setInterval(refresh, 15000); return () => clearInterval(i) }, [c.s, refresh])
  const topics = useMemo(() => { const mt = new Map(topicStats(mine).map((x) => [x.topic, x])); return [...new Set(s.problems.map((p) => p.topic))].map((tp) => ({ tp, rate: mt.get(tp) ? Math.round(mt.get(tp)!.solveRate) : null })) }, [mine, s])
  void peers
  return (
    <Card pad="p-0" className="overflow-hidden" aria-labelledby="hero-title">
      <div className="grid lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 p-6">
          <div className="flex flex-wrap items-center gap-2"><Badge tone="brand">Next lab</Badge><span className="eyebrow">{s.id}</span></div>
          <h2 id="hero-title" className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.02em]">{s.title}</h2>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
            {[['Subject', s.subject.replace(' Lab', ''), <FlaskConical key="a" size={13} />], ['Date', fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric' }), <CalendarDays key="b" size={13} />], ['Time', `${s.startTime}–${s.endTime}`, <Clock key="c" size={13} />], ['Problems', String(s.problems.length), <BookOpen key="d" size={13} />], ['Total marks', String(s.totalMarks), <Award key="e" size={13} />]].map(([k, v, ic]) => (
              <div key={String(k)}><dt className="flex items-center gap-1.5 text-[12px] text-muted"><span className="text-faint">{ic}</span>{k}</dt><dd className="num mt-1 text-[15px] font-semibold tracking-[-0.01em]">{v}</dd></div>))}
          </dl>
          <div className="mt-6 border-t border-line pt-4"><div className="eyebrow mb-2">Topics in this lab</div>
            <ul className="flex flex-wrap gap-2">{topics.map((x) => <li key={x.tp} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[12.5px]"><span className="font-medium">{x.tp}</span><span className="num text-[11.5px] text-muted">{x.rate === null ? 'new topic' : `you solve ${x.rate}%`}</span></li>)}</ul></div>
        </div>
        <div className="dotgrid flex flex-col justify-between gap-6 border-t border-line bg-sunken/60 p-6 lg:border-l lg:border-t-0">
          <div>
            <div className="eyebrow">{c.s > 0 ? 'Starts in' : 'Scheduled time reached'}</div>
            {c.s > 0 ? (
              <div className="mt-2 flex items-baseline gap-1 font-mono" role="timer" aria-label={`${t.d} days ${t.h} hours ${t.m} minutes ${t.s} seconds until the lab starts`}>
                {t.d > 0 && <><span className="num text-[42px] font-medium leading-none tracking-[-0.04em]">{t.d}</span><span className="mr-2 text-[13px] text-muted">d</span></>}
                <span className="num text-[42px] font-medium leading-none tracking-[-0.04em]">{t.h}<span className="text-faint">:</span>{t.m}<span className="text-faint">:</span><span className="text-muted">{t.s}</span></span>
              </div>) : <p className="mt-2 text-[14px] text-ink2">Waiting for your teacher to open the lab. This page will switch to your live session automatically.</p>}
            <p className="mt-3 text-[12.5px] text-muted">{s.settings.ai === 'limited' ? `AI assistant: ${s.settings.aiLimit} requests per problem` : s.settings.ai === 'disabled' ? 'AI assistant is off for this lab' : 'AI assistant follows each problem’s own policy'}</p>
          </div>
          <div className="space-y-2"><Button v="primary" className="h-9 w-full text-[13px]" disabled={c.s > 0} icon={<Code2 size={14} />}>{c.s > 0 ? 'Opens when the lab starts' : 'Waiting to start'}</Button><Button className="w-full" onClick={() => nav(`/student/sessions/${s.id}`)}>Lab details</Button></div>
        </div>
      </div>
    </Card>
  )
}

export function Overview({ activity, quality, aiRequests }: { activity: StudentActivityResponse; quality: StudentCodeQualityResponse; aiRequests: StudentAiRequestsResponse }) {
  const S = useStudent()
  const { me, mine, att, a, c, rk, peers, clsSeries, live, upcoming, pendingProblems } = S
  const [hour, setHour] = useState(12)
  useEffect(() => setHour(new Date().getHours()), [])
  const first = me.name.split(' ')[0]
  const insights = useMemo(() => studentInsights(mine, peers), [mine, peers])
  const grid = activity.weeks
  const weekly = useMemo(() => weeklyTotals(grid, 8), [grid])
  const ua = useMemo(() => unassisted(mine), [mine])
  const q = quality.items
  const aiCounts = useMemo(() => { const h = aiRequests.requests; const hints = h.filter((x) => x.type === 'Conceptual hint').length; return { hints, debug: h.length - hints } }, [aiRequests])
  const topics = useMemo(() => { const cm = new Map(topicStats(peers).map((t) => [t.topic, t])); let ts = topicStats(mine).filter((t) => t.attended >= 2); if (ts.length < 2) ts = topicStats(mine); return ts.map((t) => ({ ...t, cls: cm.get(t.topic)?.solveRate ?? 0, d: t.solveRate - (cm.get(t.topic)?.solveRate ?? 0) })).sort((x, y) => y.d - x.d) }, [mine, peers])
  const dm = useMemo(() => byDifficulty(mine), [mine]), dc = useMemo(() => byDifficulty(peers), [peers])
  const trend = att.map((r) => ({ x: short(r.title), You: r.score, 'Class average': clsSeries.get(r.key)?.score ?? null }))
  const solvedVs = att.map((r) => ({ x: short(r.title), Assigned: r.problems.length, Solved: r.problems.filter((p) => p.solved).length }))
  const qTrend = att.map((r) => ({ x: short(r.title), You: agg([r]).quality || null, 'Class average': clsSeries.get(r.key)?.quality ?? null }))
  const aiTrend = att.map((r) => ({ x: short(r.title), You: agg([r]).aiRate, 'Class average': clsSeries.get(r.key)?.aiRate ?? null }))
  const best = q.filter((x) => x.score !== null).sort((x, y) => (y.score ?? 0) - (x.score ?? 0))[0], focus = q.filter((x) => x.score !== null && x.key !== 'correctness').sort((x, y) => (x.score ?? 0) - (y.score ?? 0))[0]
  const lastTen = useMemo(() => att.flatMap((r) => r.problems.filter((p) => p.solved)).slice(-10), [att])
  const IT = { ok: 'bg-oksoft text-ok', warn: 'bg-warnsoft text-warn', ai: 'bg-aisoft text-ai', neutral: 'bg-sunken text-muted' } as const
  const IIc = { acc: TrendingUp, time: Clock, best: Award, weak: Lightbulb, ai: Sparkles } as Record<string, typeof Award>

  return (
    <Page className="max-w-[1240px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <div className="eyebrow">{me.branch} · {me.semester} · Group {me.group}</div>
          <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-[-0.025em]">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {first}</h1>
          <p className="mt-1.5 max-w-xl text-[13.5px] text-muted">{live ? <>You’re in a live lab. <span className="font-medium text-ink2">{live.stats.solved} of {live.problems.length} problems solved</span> so far.</> : upcoming[0] ? <>Your next lab is <span className="font-medium text-ink2">{upcoming[0].title.split(' · ')[1] ?? upcoming[0].title}</span>.</> : 'You’re all caught up.'}{insights[0] && insights[0].tone === 'ok' && <> {insights[0].title}.</>}</p>
        </div>
        {rk && <div className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-2.5"><div><div className="eyebrow">Class rank</div><div className="mt-0.5 flex items-baseline gap-1.5"><span className="num text-[22px] font-semibold leading-none tracking-[-0.02em]">#{rk.rank}</span><span className="num text-[12px] text-muted">of {rk.of}</span><Move d={rk.prev !== null ? rk.prev - rk.rank : null} /></div></div></div>}
      </header>

      {live ? <LiveHero live={live} /> : upcoming[0] ? <UpcomingHero s={upcoming[0]} /> : <Card><p className="text-[13.5px] text-muted">No labs are scheduled for your group right now. New sessions appear here as soon as your teacher schedules them.</p></Card>}

      <div>
        <h2 className="mb-3 text-[15px] font-semibold tracking-[-0.01em]">Your numbers</h2>
        <div className="grid gap-4 lg:grid-cols-12">
          <Tile className="lg:col-span-7" eyebrow="Average score" right={<Dlt v={a.score - c.score} unit=" pts" />}>
            <div className="flex items-end gap-3"><span className="num text-[44px] font-semibold leading-none tracking-[-0.04em]">{Math.round(a.score)}<span className="text-[22px] text-muted">%</span></span><span className="num pb-1.5 text-[13px] text-muted">class average {Math.round(c.score)}%</span></div>
            <div className="mt-2 h-[170px]"><Lines data={trend} lines={[{ key: 'You', label: first, color: SERIES[0] }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} unit="%" domain={[0, 100]} gaps /></div>
          </Tile>
          <Tile className="lg:col-span-5" eyebrow="Class rank">
            {rk ? <>
              <div className="flex items-end justify-between gap-3"><div className="flex items-baseline gap-2"><span className="num text-[44px] font-semibold leading-none tracking-[-0.04em]">#{rk.rank}</span><span className="num text-[14px] text-muted">of {rk.of}</span></div><Move d={rk.prev !== null ? rk.prev - rk.rank : null} className="pb-1.5 text-[14px]" /></div>
              <div className="mt-4"><div className="relative h-2 rounded-full bg-sunken"><div className="absolute inset-y-0 left-0 rounded-full bg-brand/70" style={{ width: `${rk.percentile}%` }} /><span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand shadow" style={{ left: `${rk.percentile}%` }} /></div><div className="mt-2 flex justify-between text-[11.5px] text-muted"><span>Lowest</span><span className="font-medium text-ink2">Ahead of {rk.percentile}% of the class</span><span>Top</span></div></div>
              {rk.hist.length > 1 && <div className="mt-4 flex items-center gap-3 border-t border-line pt-3"><div className="w-28"><Sparkline data={rk.hist.map((r) => -r)} height={30} /></div><span className="text-[12px] text-muted">Rank after each lab: {rk.hist.map((r) => `#${r}`).join(' → ')}</span></div>}
              <Link href="/student/leaderboard" className="mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px] font-medium text-brandink hover:underline">View leaderboard<ArrowRight size={12} /></Link>
            </> : <p className="text-[13px] text-muted">Your rank appears after your first completed lab.</p>}
          </Tile>

          <Tile className="lg:col-span-4" eyebrow="Problems">
            <div className="flex items-center gap-5">
              <Ring value={a.assigned ? (a.solved / a.assigned) * 100 : 0} size={104} stroke={10} label={`${a.solved} of ${a.assigned} problems solved`}><span className="num text-[22px] font-semibold leading-none">{a.solved}</span><span className="num text-[11px] text-muted">of {a.assigned}</span></Ring>
              <dl className="space-y-2.5 text-[13px]"><div><dt className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-full bg-brand" />Solved</dt><dd className="num font-semibold">{a.solved}</dd></div><div><dt className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-full bg-warn" />Pending</dt><dd className="num font-semibold">{pendingProblems}<span className="ml-1 text-[11.5px] font-normal text-muted">in your next labs</span></dd></div></dl>
            </div>
          </Tile>
          <Tile className="lg:col-span-4" eyebrow="Attendance" right={<span className="num text-[12px] text-muted">{a.labsDone} of {a.n} labs</span>}>
            <div className="flex items-baseline gap-1"><span className="num text-[36px] font-semibold leading-none tracking-[-0.03em]">{Math.round(a.attendance)}</span><span className="text-[16px] text-muted">%</span></div>
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Attendance by lab">{mine.map((r) => <li key={r.lab} title={`${short(r.title)} · ${fmtDate(r.date)}: ${r.attended ? 'present' : 'absent'}`} className={cn('flex size-8 items-center justify-center rounded-lg text-[10.5px] font-semibold', r.attended ? 'bg-oksoft text-ok' : 'bg-errsoft text-err')}>{r.attended ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}</li>)}</ul>
            <p className="mt-auto pt-3 text-[12px] text-muted">Class average {Math.round(c.attendance)}%</p>
          </Tile>
          <Tile className="lg:col-span-4" eyebrow="How you solve">
            <div className="flex items-center gap-4"><Ring value={a.firstAttempt} size={84} stroke={8} color="var(--ok)" label={`First-attempt accuracy ${Math.round(a.firstAttempt)}%`}><span className="num text-[18px] font-semibold leading-none">{Math.round(a.firstAttempt)}%</span></Ring><div className="text-[12.5px] text-muted"><div className="font-medium text-ink2">First-attempt accuracy</div>Problems accepted on your first submission</div></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3"><div><dt className="text-[12px] text-muted">Avg attempts</dt><dd className="num mt-0.5 text-[18px] font-semibold">{a.attempts.toFixed(1)}</dd></div><div><dt className="text-[12px] text-muted">Avg solving time</dt><dd className="num mt-0.5 text-[18px] font-semibold">{a.solveMin.toFixed(1)}<span className="ml-0.5 text-[12px] font-normal text-muted">min</span></dd></div></dl>
          </Tile>

          <Tile className="lg:col-span-4" eyebrow="Code quality" right={<Badge tone="neutral">Estimated</Badge>}>
            <div className="flex justify-center"><Gauge value={a.quality} color={a.quality >= 75 ? 'var(--ok)' : 'var(--warn)'} /></div>
            <ul className="mt-3 space-y-2 border-t border-line pt-3" aria-label="Top criteria">{q.filter((x) => x.score !== null).slice(0, 5).map((x) => <li key={x.key} className="flex items-center gap-2.5 text-[12px]"><span className="w-[112px] shrink-0 truncate text-muted">{x.label}</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-brand" style={{ width: `${x.score}%`, opacity: x.basis === 'estimated' ? 0.55 : 1 }} /></div><span className="num w-6 text-right font-medium">{x.score}</span></li>)}</ul>
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-faint">{best && <>Strongest: <span className="font-medium text-ink2">{best.label}</span>. </>}{focus && <>Best next step: <span className="font-medium text-ink2">{focus.label}</span>.</>}</p>
            <Link href="/student/quality" className="mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px] font-medium text-brandink hover:underline">Quality breakdown<ArrowRight size={12} /></Link>
          </Tile>
          <Tile className="lg:col-span-4" tone="ai" eyebrow="Recorded AI assistance">
            <div className="flex items-baseline gap-2"><span className="num text-[36px] font-semibold leading-none tracking-[-0.03em] text-ai">{Math.round(a.aiRate)}%</span><span className="text-[12.5px] text-muted">of problems had a recorded request</span></div>
            <div className="mt-4"><div className="mb-1.5 text-[12.5px] font-medium text-ink2">{ua.lastFree} of your last {ua.last} solves were independent</div><ul className="flex gap-1.5" aria-label="Last ten solved problems">{lastTen.map((p, i) => <li key={i} title={p.title + (p.ai ? ` · ${p.ai} request${p.ai > 1 ? 's' : ''}` : ' · no recorded assistance')} className={cn('h-6 flex-1 rounded-md', p.ai === 0 ? 'bg-ai' : 'bg-ai/20 ring-1 ring-inset ring-ai/30')} />)}</ul><div className="mt-1.5 flex gap-4 text-[11px] text-muted"><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-ai" />No recorded request</span><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-ai/25 ring-1 ring-ai/30" />Assisted</span></div></div>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-ai/15 pt-3 text-center"><div><dt className="text-[11px] text-muted">Hints</dt><dd className="num mt-0.5 text-[16px] font-semibold text-ai">{aiCounts.hints}</dd></div><div><dt className="text-[11px] text-muted">Debugging</dt><dd className="num mt-0.5 text-[16px] font-semibold text-ai">{aiCounts.debug}</dd></div><div><dt className="text-[11px] text-muted">Assisted problems</dt><dd className="num mt-0.5 text-[16px] font-semibold text-ai">{ua.assisted}</dd></div></dl>
            <Link href="/student/ai" className="mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px] font-medium text-ai hover:underline">Independence dashboard<ArrowRight size={12} /></Link>
          </Tile>
          <Tile className="lg:col-span-4" eyebrow="Insights" title="What’s going well">
            {insights.length === 0 ? <p className="text-[13px] text-muted">Insights appear after a couple of labs.</p> : (
              <ul className="space-y-3">{insights.map((i) => { const Ic = IIc[i.id] ?? Lightbulb; return (
                <li key={i.id} className="flex gap-2.5"><span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md', IT[i.tone])}><Ic size={13} /></span><div className="min-w-0"><div className="text-[13px] font-medium leading-snug">{i.title}</div><p className="mt-0.5 text-[12px] leading-relaxed text-muted">{i.evidence}</p></div></li>) })}</ul>)}
          </Tile>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-[15px] font-semibold tracking-[-0.01em]">Your analytics</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Solved vs assigned" sub="Problems in each lab" height={220} legend={[{ label: 'Assigned', color: 'var(--line-2)' }, { label: 'Solved', color: 'var(--brand)' }]}>
            <Bars data={solvedVs} bars={[{ key: 'Assigned', label: 'Assigned', color: 'var(--line-2)' }, { key: 'Solved', label: 'Solved', color: 'var(--brand)' }]} />
          </ChartCard>
          <ChartCard title="Weekly submission activity" sub="Last 8 weeks, labs and practice" height={220} legend={[{ label: 'Lab', color: 'var(--brand)' }, { label: 'Practice', color: 'var(--c-teal)' }]} note="Practice submissions are simulated for the prototype.">
            <Bars data={weekly} stacked bars={[{ key: 'Lab', label: 'Lab', color: 'var(--brand)' }, { key: 'Practice', label: 'Practice', color: 'var(--c-teal)' }]} />
          </ChartCard>
          <Panel title="Topic strengths and weaknesses" sub="Share solved. The dark tick is the class average.">
            {topics.length === 0 ? <p className="text-[13px] text-muted">Not enough problems yet.</p> : <HBars labelWidth={140} rows={topics.map((t) => ({ label: t.topic, sub: `${t.solved} of ${t.attended}`, value: Math.round(t.solveRate), marker: Math.round(t.cls), color: t.d >= 10 ? 'var(--ok)' : t.d <= -10 ? 'var(--warn)' : 'var(--brand)', badge: t.d >= 10 ? <Badge tone="ok">Strength</Badge> : t.d <= -10 ? <Badge tone="warn">Practice</Badge> : <span className="w-[62px]" /> }))} />}
          </Panel>
          <Panel title="Difficulty-wise completion" sub="Share of assigned problems you solved">
            <HBars labelWidth={110} rows={DIFFS.filter((d) => dm[d].assigned > 0).map((d) => ({ label: d, sub: `${dm[d].solved} of ${dm[d].assigned}`, value: Math.round((dm[d].solved / dm[d].assigned) * 100), marker: dc[d].assigned ? Math.round((dc[d].solved / dc[d].assigned) * 100) : undefined, color: d === 'Easy' ? 'var(--ok)' : d === 'Medium' ? 'var(--warn)' : 'var(--err)' }))} />
          </Panel>
          <Panel className="lg:col-span-2" title="Activity" sub="Submissions per day over the last 36 weeks. Includes simulated practice on the problem library.">
            <ActivityHeatmap grid={grid} />
          </Panel>
          <ChartCard title="Code quality trend" sub="Estimated quality of your accepted solutions" height={210} legend={[{ label: first, color: SERIES[0] }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]}>
            <Lines data={qTrend} lines={[{ key: 'You', label: first, color: SERIES[0] }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} domain={[50, 100]} gaps />
          </ChartCard>
          <ChartCard title="AI assistance trend" sub="Problems with a recorded request, by lab" height={210} legend={[{ label: first, color: 'var(--ai)' }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]}>
            <Lines data={aiTrend} lines={[{ key: 'You', label: first, color: 'var(--ai)' }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} unit="%" domain={[0, 'auto']} gaps />
          </ChartCard>
        </div>
      </div>
      <p className="flex items-center gap-2 text-[12px] text-faint"><Radio size={12} />Figures are prototype analytics built from your lab results. Recorded AI assistance covers requests made inside LabCode only.</p>
    </Page>
  )
}
void ProgressBar
