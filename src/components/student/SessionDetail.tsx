'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Award, CalendarDays, CalendarX2, Check, ChevronDown, Clock, Code2, FlaskConical, Info, MessageSquareText, Radio, Sparkles, X } from 'lucide-react'
import { agg, OUTCOME_LABEL, short } from '@/lib/analytics'
import type { LabRecord, ProblemRecord, StudentFeedbackResponse } from '@/services/students/types'
import type { Submission } from '@/services/submissions/types'
import { attemptsOf } from '@/services/sessions/mock/live-sim'
import { labMarks, marksOf } from '@/lib/student-analytics'
import { useApp, useCountdown } from '@/lib/store'
import { CodeBlock } from '../Code'
import { fmtDate } from '../analytics-bits'
import { CELLS } from '../monitor-bits'
import { Badge, Button, Card, LiveDot, Page, ProgressBar, cn, diffTone } from '../ui'
import { Panel, StatCard } from '../charts'
import { fmtCountdown } from './bits'
import { useStudent } from './StudentProvider'

const Back = () => <Link href="/student/sessions" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink"><ArrowLeft size={13} />My Lab Sessions</Link>
const STATUS_TONE = { Accepted: 'ok', 'Wrong answer': 'err', 'Compile error': 'warn', 'Runtime error': 'err', 'Time limit': 'warn' } as const

function Question({ rec, p, i, defaultOpen, submissions, feedback }: { rec: LabRecord; p: ProblemRecord; i: number; defaultOpen: boolean; submissions: Submission[]; feedback: StudentFeedbackResponse }) {
  const [open, setOpen] = useState(defaultOpen)
  const subs = useMemo(() => submissions.filter((x) => x.labId === rec.lab && x.pid === p.pid).sort((a, b) => a.n - b.n), [submissions, rec.lab, p.pid])
  const last = subs[subs.length - 1]
  const tests = last?.testResults ?? []
  const src = p.attempted && last ? last.source : null
  const note = feedback.problems.find((x) => x.labId === rec.lab && x.pid === p.pid)?.text ?? null
  const state = p.solved ? (p.firstTry ? { l: 'Solved first try', t: 'ok' as const } : { l: 'Solved', t: 'ok' as const }) : p.attempted ? { l: 'Not solved', t: 'err' as const } : { l: 'Not attempted', t: 'neutral' as const }
  const marks = marksOf(p)
  return (
    <li className="rounded-card border border-line bg-surface">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 text-left">
        <span className="num flex size-7 shrink-0 items-center justify-center rounded-lg bg-sunken text-[12px] font-semibold text-muted">P{i + 1}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold tracking-[-0.01em]">{p.title}</span><span className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-muted"><Badge tone={diffTone(p.diff)}>{p.diff}</Badge>{p.topic}<span className="font-mono text-[11px] text-faint">{p.pid}</span></span></span>
        <Badge tone={state.t}>{state.t === 'ok' ? <Check size={11} strokeWidth={3} /> : state.t === 'err' ? <X size={11} strokeWidth={3} /> : null}{state.l}</Badge>
        <span className="num w-[72px] text-right text-[14px] font-semibold">{marks}<span className="font-normal text-faint">/{p.marks}</span></span>
        <span className="num hidden w-[70px] text-right text-[12.5px] text-muted sm:block">{p.subs} attempt{p.subs === 1 ? '' : 's'}</span>
        {p.ai > 0 && <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ai"><Sparkles size={11} />{p.ai}</span>}
        <ChevronDown size={15} className={cn('text-faint transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-5 border-t border-line px-4 py-4">
          {!p.attempted ? <p className="text-[13px] text-muted">You didn’t open this problem during the lab, so there’s no submission to show.</p> : <>
            <div className="grid gap-4 sm:grid-cols-4">
              {[['Marks', `${marks} of ${p.marks}`], ['Attempts', String(p.subs)], ['Time spent', `${Math.max(1, Math.round(p.mins))} min`], ['Tests passed', last ? `${last.passed} of ${last.tests}` : '–']].map(([k, v]) => <div key={k}><div className="text-[12px] text-muted">{k}</div><div className="num mt-0.5 text-[16px] font-semibold">{v}</div></div>)}
            </div>
            <div>
              <div className="eyebrow mb-2">Test cases · final submission</div>
              {last?.status === 'Compile error' ? <p className="text-[13px] text-muted">The final submission didn’t compile, so no tests ran.</p> : (
                <ul className="grid gap-1.5 sm:grid-cols-2">{tests.map((t) => <li key={t.i} className={cn('flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px]', t.pass ? 'border-ok/20 bg-oksoft/60' : 'border-err/25 bg-errsoft/70')}>{t.pass ? <Check size={13} strokeWidth={3} className="shrink-0 text-ok" /> : <X size={13} strokeWidth={3} className="shrink-0 text-err" />}<span className="min-w-0 flex-1 truncate text-ink2">{t.label}</span>{t.hidden && <span className="text-[10.5px] uppercase tracking-wide text-faint">hidden</span>}</li>)}</ul>)}
            </div>
            {src && <div><div className="mb-2 flex items-center justify-between"><span className="eyebrow">Source code · {p.solved ? 'accepted submission' : 'final submission'}</span><span className="font-mono text-[10.5px] text-faint">{p.pid === 'LC-110' ? 'SQL' : 'Java'} · read-only</span></div>
              <CodeBlock code={src.text} flag={src.bugLine} className="max-h-[320px]" />
              {src.bugLine >= 0 && <p className="mt-2 flex items-start gap-1.5 text-[12px] text-muted"><Info size={13} className="mt-0.5 shrink-0 text-faint" /><span><span className="font-medium text-ink2">Estimated.</span> {src.note} This is a heuristic comparison with the reference solution, not a verdict.</span></p>}</div>}
            <div><div className="eyebrow mb-2">Attempt history</div>
              <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line">{subs.map((x) => <li key={x.id} className="flex items-center gap-3 px-3 py-2 text-[12.5px]"><span className="num w-5 text-faint">#{x.n}</span><Badge tone={STATUS_TONE[x.status]}>{x.status}</Badge><span className="num text-muted">{x.status === 'Compile error' ? 'did not run' : `${x.passed}/${x.tests} tests`}</span><span className="num ml-auto text-faint">{x.at.slice(11)}</span></li>)}</ol></div>
            {p.ai > 0 && <p className="flex items-center gap-2 rounded-lg bg-aisoft px-3 py-2 text-[12.5px] text-ink2"><Sparkles size={13} className="shrink-0 text-ai" />You made {p.ai} AI assistant request{p.ai > 1 ? 's' : ''} on this problem. That’s allowed within the lab’s rules and is only recorded for your own reflection.</p>}
          </>}
          {note && <div className="flex gap-2.5 rounded-lg border border-line bg-sunken/50 px-3 py-2.5 text-[12.5px]"><MessageSquareText size={14} className="mt-0.5 shrink-0 text-faint" /><div><div className="font-medium text-ink2">{feedback.author}</div><p className="mt-0.5 text-muted">{note}</p></div></div>}
        </div>)}
    </li>
  )
}

function Completed({ rec, code, submissions, feedback }: { rec: LabRecord; code: string; submissions: Submission[]; feedback: StudentFeedbackResponse }) {
  const { me, ds, sessions, clsSeries } = useStudent()
  const s = sessions.find((x) => x.id === code)!
  const g = agg([rec]), m = labMarks(rec), fb = feedback.labs.find((x) => x.labId === rec.lab), cl = clsSeries.get(rec.key)
  const rank = useMemo(() => { const rs = ds.recs.filter((r) => r.key === rec.key && r.attended).map((r) => ({ sid: r.sid, score: r.score, t: agg([r]).solveMin || 999 })).sort((a, b) => b.score - a.score || a.t - b.t); return { n: rs.findIndex((x) => x.sid === me.id) + 1, of: rs.length } }, [ds, rec.key, me.id])
  const firstOpen = Math.max(0, rec.problems.findIndex((p) => !p.solved))
  return (
    <>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Lab summary">
        <StatCard label="Score" value={rec.score} unit="%" sub={cl ? <span>{m.earned} of {m.total} marks · class {Math.round(cl.score)}%</span> : `${m.earned} of ${m.total} marks`} />
        <StatCard label="Attendance" value="Present" tone="ok" sub={`${s.startTime}–${s.endTime}`} />
        <StatCard label="Accuracy" value={Math.round(g.acceptance)} unit="%" sub={`${g.accepted} of ${g.subs} submissions`} />
        <StatCard label="Avg solve time" value={g.solveMin ? g.solveMin.toFixed(1) : '–'} unit="min" sub={`${g.attempts.toFixed(1)} attempts per problem`} />
        <StatCard label="AI assistance" value={g.ai} tone="ai" unit={g.ai === 1 ? 'request' : 'requests'} sub={g.aiRate ? `on ${Math.round((g.aiRate / 100) * g.attempted)} of ${g.attempted} problems` : 'solved independently'} />
        <StatCard label="Lab rank" value={s.settings.showLeaderboard ? `#${rank.n}` : 'Private'} unit={s.settings.showLeaderboard ? `of ${rank.of}` : undefined} sub={s.settings.showLeaderboard ? <Link href="/student/leaderboard" className="font-medium text-brandink hover:underline">See leaderboard</Link> : 'Your teacher keeps lab rankings hidden'} />
      </section>
      <Panel title="Teacher feedback" right={<MessageSquareText size={15} className="text-faint" />}>
        {fb ? <div><p className="text-[13.5px] leading-relaxed text-ink2">{fb.text}</p><p className="mt-2 text-[12px] text-muted">{feedback.author} · {fmtDate(fb.date, { month: 'short', day: 'numeric', year: 'numeric' })}</p></div> : <p className="text-[13px] text-muted">Your teacher hasn’t added feedback for this lab yet. You’ll see it here as soon as they do.</p>}
      </Panel>
      <div><h2 className="mb-3 text-[15px] font-semibold tracking-[-0.01em]">Question-wise results</h2><ul className="space-y-3">{rec.problems.map((p, i) => <Question key={p.pid} rec={rec} p={p} i={i} defaultOpen={i === firstOpen} submissions={submissions} feedback={feedback} />)}</ul></div>
    </>
  )
}

function LiveView({ code }: { code: string }) {
  const { live } = useStudent(), { toast } = useApp()
  const c = useCountdown(live?.s.telemetry?.remainingSec ?? 0)
  if (!live || live.s.id !== code) return null
  const aiLimit = live.s.settings.ai === 'limited' ? live.s.settings.aiLimit : null
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-ok/25 bg-oksoft px-4 py-3 text-[13px]"><span className="flex items-center gap-2 text-ink2"><Radio size={15} className="text-ok" /><span><span className="font-medium text-ok">Live now.</span> {live.stats.solved} of {live.problems.length} solved · {live.earned} of {live.total} marks.</span></span><span className="num font-mono text-[15px] font-medium" role="timer">{c.h}:{c.m}:{c.sec} left</span></div>
      <ul className="space-y-3">{live.problems.map((p, i) => {
        const cell = live.stu.cells[i], m = CELLS[cell.st], tries = cell.kinds.length + (cell.st === 'A' ? 1 : 0), last = attemptsOf(live.stu, i, p, live.sim.t).slice(-1)[0]
        return (
          <li key={p.code} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-line bg-surface px-4 py-3.5">
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg border [&>svg]:size-[14px]', m.cls)}>{m.icon}</span>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[14px] font-semibold tracking-[-0.01em]">P{i + 1} · {p.title}</span><Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge></div><div className="mt-0.5 text-[12.5px] text-muted">{p.topic} · {p.marks} marks · {m.label}{tries > 0 && ` · ${tries} attempt${tries > 1 ? 's' : ''}`}{last && cell.st !== 'A' && ` · last: ${last.status.toLowerCase()}, ${last.passed}/${last.total} tests`}</div></div>
            <span className={cn('inline-flex items-center gap-1 text-[12px]', cell.ai ? 'font-medium text-ai' : 'text-faint')}><Sparkles size={11} />{aiLimit ? `${cell.ai} of ${aiLimit}` : cell.ai} AI</span>
            <Button size="sm" v={cell.st === 'A' ? 'outline' : 'primary'} icon={<Code2 size={13} />} onClick={() => toast('The code editor opens here in the full product.')}>{cell.st === 'A' ? 'Review' : cell.st === 'N' ? 'Start' : 'Continue'}</Button>
          </li>) })}</ul>
    </>
  )
}

function Upcoming({ code }: { code: string }) {
  const { sessions, mine, ctx } = useStudent()
  const s = sessions.find((x) => x.id === code)!
  const c = useCountdown(s.inSec), t = fmtCountdown(c.s)
  const rates = useMemo(() => { const by = new Map<string, { a: number; s: number }>(); for (const r of mine) if (r.attended) for (const p of r.problems) { const x = by.get(p.topic) ?? { a: 0, s: 0 }; x.a++; if (p.solved) x.s++; by.set(p.topic, x) } return by }, [mine])
  return (
    <>
      <Card pad="p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div><div className="eyebrow">Starts in</div><div className="num mt-1 font-mono text-[34px] font-medium leading-none tracking-[-0.03em]">{t.d > 0 && <>{t.d}<span className="mr-2 text-[14px] text-muted">d</span></>}{t.h}<span className="text-faint">:</span>{t.m}<span className="text-faint">:</span><span className="text-muted">{t.s}</span></div></div><Button v="primary" disabled icon={<Code2 size={14} />}>Opens when the lab starts</Button></div></Card>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel title={`Problems · ${s.problems.length}`} sub={`${s.totalMarks} marks in total`}>
          <ul className="divide-y divide-line">{s.problems.map((p, i) => { const r = rates.get(p.topic); return (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"><span className="num flex size-7 items-center justify-center rounded-lg bg-sunken text-[12px] font-semibold text-muted">P{i + 1}</span><div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium">{p.title}</div><div className="text-[12px] text-muted">{p.topic} · {p.marks} marks · {p.tests} tests</div></div><Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge><span className="num w-[110px] text-right text-[12px] text-muted">{r ? `you solve ${Math.round((r.s / r.a) * 100)}%` : 'new topic'}</span></li>) })}</ul>
        </Panel>
        <Panel title="Rules for this lab">
          <dl className="divide-y divide-line text-[13px]">{[['Late submissions', ctx.catalog.lateRules.find((x) => x.v === s.settings.lateRule)?.t ?? s.settings.lateRule], ['Auto-submit at end', s.settings.autoSubmit ? 'On' : 'Off'], ['AI assistant', ctx.catalog.sessionAiModes.find((x) => x.v === s.settings.ai)?.t + (s.settings.ai === 'limited' ? ` (${s.settings.aiLimit} per problem)` : '')], ['Languages', s.settings.lockLanguages ? 'As set per problem' : 'Any supported']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right text-ink2">{v}</dd></div>)}</dl>
        </Panel>
      </div>
    </>
  )
}

function Missed({ rec, code, author }: { rec: LabRecord; code: string; author: string }) {
  const { sessions } = useStudent()
  const s = sessions.find((x) => x.id === code)!
  return (
    <>
      <div role="status" className="flex items-start gap-3 rounded-card border border-err/25 bg-errsoft px-4 py-3 text-[13px]"><CalendarX2 size={16} className="mt-0.5 shrink-0 text-err" /><div><div className="font-medium text-err">You weren’t present for this lab</div><p className="mt-0.5 text-ink2">It counts as an absence in your attendance. If you had a good reason, ask {author} about a make-up session.</p></div></div>
      <Panel title="What it covered" sub="Worth reviewing on your own, even though it wasn’t scored for you">
        <ul className="divide-y divide-line">{rec.problems.map((p, i) => <li key={p.pid} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"><span className="num flex size-7 items-center justify-center rounded-lg bg-sunken text-[12px] font-semibold text-muted">P{i + 1}</span><div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium">{p.title}</div><div className="text-[12px] text-muted">{p.topic} · {p.marks} marks</div></div><Badge tone={diffTone(p.diff)}>{p.diff}</Badge></li>)}</ul>
        <p className="mt-4 text-[12px] text-faint">{s.totalMarks} marks were available. The problems stay in the library for practice.</p>
      </Panel>
    </>
  )
}

export function SessionDetail({ code, submissions, feedback }: { code: string; submissions: Submission[]; feedback: StudentFeedbackResponse }) {
  const { sessions, mine, live } = useStudent()
  const s = sessions.find((x) => x.id === code)
  if (!s) notFound()
  const rec = mine.find((r) => r.lab === code)
  const isLive = s.status === 'Live' && live?.s.id === code
  return (
    <Page className="max-w-[1100px] space-y-6">
      <div>
        <Back />
        <header className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            {isLive ? <span className="inline-flex items-center gap-1.5 rounded-md bg-oksoft px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-ok"><LiveDot />Live</span> : <Badge tone={s.status === 'Upcoming' ? 'brand' : rec && !rec.attended ? 'err' : 'neutral'}>{s.status === 'Completed' && rec && !rec.attended ? 'Missed' : s.status}</Badge>}
            <span className="eyebrow">{s.id}</span>
          </div>
          <h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">{s.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted"><span className="inline-flex items-center gap-1.5"><FlaskConical size={13} className="text-faint" />{s.subject}</span><span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-faint" />{fmtDate(s.date, { weekday: 'long', month: 'long', day: 'numeric' })}</span><span className="num inline-flex items-center gap-1.5"><Clock size={13} className="text-faint" />{s.startTime}–{s.endTime}</span><span className="inline-flex items-center gap-1.5"><Award size={13} className="text-faint" />{s.problems.length} problems · {s.totalMarks} marks</span></p>
        </header>
      </div>
      {isLive ? <LiveView code={code} /> : s.status === 'Upcoming' ? <Upcoming code={code} /> : s.status === 'Completed' && rec ? (rec.attended ? <Completed rec={rec} code={code} submissions={submissions} feedback={feedback} /> : <Missed rec={rec} code={code} author={feedback.author} />) : <Panel title="Session"><p className="text-[13px] text-muted">{s.status === 'Cancelled' ? `This lab was cancelled. ${s.cancelReason}` : 'Details for this session aren’t available yet.'}</p></Panel>}
    </Page>
  )
}
void short; void OUTCOME_LABEL; void ProgressBar
