'use client'
import { useMemo, useState, useTransition } from 'react'
import type { CourseCatalog } from '@/services/courses/types'
import Link from 'next/link'
import { ArrowLeft, CalendarClock, Check, Circle, Copy, FlaskConical, GraduationCap, Info, Pencil, Play, Radio, Search, Square, Trash2, Users, XCircle } from 'lucide-react'
import { cancelSession, deleteSession, duplicateSession, startSession } from '@/services/sessions/actions'
import { endLiveSessions } from '@/services/sessions/actions'
import { classStats, probStats, stuStats, warmSim, type SimProblem } from '@/services/sessions/mock/live-sim'
import { fmtDay } from '@/lib/session-types'
import { type Session } from '@/services/sessions/types'
import { type StudentSummary } from '@/services/students/types'
import { useApp, fmtIn } from '@/lib/store'
import { Field, inputCls, Modal, Textarea } from './forms'
import { SessionStatusBadge, cohortOf, durationText, hash100, timeRange } from './session-bits'
import { Badge, Button, Card, EmptyState, Page, ProgressBar, SectionHead, cn, diffTone } from './ui'

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(n)))
type Row = { s: StudentSummary; attended: boolean; solved: number; score: number }
type Perf = { rows: Row[]; perProblem: number[]; subs: number; accepted: number; accuracy: number; avgAttempts: number; aiRate: number; completion: number; attendance: number; score: number }

/** Live sessions use the same simulation as monitoring. Completed sessions spread the recorded totals over students deterministically. */
function buildPerf(s: Session, students: StudentSummary[]): Perf | null {
  const P = s.problems.length
  if (s.status === 'Live') {
    const problems: SimProblem[] = s.problems.map((p) => ({ code: p.id, title: p.title, difficulty: p.difficulty, topic: p.topic, tests: p.tests, marks: p.marks }))
    const sim = warmSim(students.map((x) => ({ id: x.id, name: x.name, roll: x.rollNo, group: x.group, session: s.id })), problems)
    const c = classStats(sim, sim.students, problems)
    const byId = new Map(sim.students.map((x) => [x.id, x]))
    const rows = students.map((x) => { const st = byId.get(x.id)!; const a = stuStats(st, problems, sim.t); return { s: x, attended: st.joined, solved: a.solved, score: clamp((a.score / Math.max(1, s.totalMarks)) * 100) } })
    return { rows, perProblem: problems.map((_, i) => clamp((probStats(sim.students, i, sim.t).solved / Math.max(1, students.length)) * 100)), subs: c.submissions, accepted: c.accepted, accuracy: c.accuracy, avgAttempts: c.joined ? +(c.submissions / c.joined).toFixed(1) : 0, aiRate: c.aiRate, completion: c.completion, attendance: students.length ? clamp((c.joined / students.length) * 100) : 0, score: c.score }
  }
  const r = s.results
  if (s.status !== 'Completed' || !r) return null
  const rows = students.map((x) => {
    const attended = hash100(x.id + s.id) < r.attendance
    const score = attended ? clamp(r.score + (hash100(x.id + s.id + 's') - 50) * 0.9) : 0
    return { s: x, attended, score, solved: attended ? clamp((score / 100) * P, 0, P) : 0 }
  })
  const shift = { Easy: 14, Medium: 2, Hard: -16 }
  const here = rows.filter((x) => x.attended).length
  return { rows, perProblem: s.problems.map((p) => clamp(r.completion + shift[p.difficulty] + (hash100(s.id + p.id) - 50) / 5)), subs: r.submissions, accepted: r.accepted, accuracy: r.submissions ? clamp((r.accepted / r.submissions) * 100) : 0, avgAttempts: here ? +(r.submissions / here).toFixed(1) : 0, aiRate: r.aiRate, completion: r.completion, attendance: r.attendance, score: r.score }
}

const Stat = ({ label, value, unit, sub, tone }: { label: string; value: string | number; unit?: string; sub?: string; tone?: 'ok' | 'warn' | 'err' }) => (
  <Card pad="px-4 py-3.5"><div className="text-[12px] text-muted">{label}</div><div className="mt-1.5 flex items-baseline gap-1.5"><span className={cn('num text-[24px] font-semibold leading-none tracking-[-0.02em]', tone === 'warn' && 'text-warn', tone === 'err' && 'text-err', tone === 'ok' && 'text-ok')}>{value}</span>{unit && <span className="num text-[12px] text-muted">{unit}</span>}</div>{sub && <div className="mt-1.5 text-[12px] text-muted">{sub}</div>}</Card>
)
const Dl = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="flex items-start justify-between gap-4 py-2 text-[13px]"><dt className="shrink-0 text-muted">{k}</dt><dd className="text-right text-ink2">{children}</dd></div>

export function SessionDetails({ session: s, students, inSec, catalog }: { session: Session; students: StudentSummary[]; inSec: number; catalog: CourseCatalog }) {
  const { nav, toast, refresh } = useApp()
  const [pending, start] = useTransition()
  const [dlg, setDlg] = useState<'start' | 'cancel' | 'delete' | 'end' | null>(null)
  const [reason, setReason] = useState(''), [reasonErr, setReasonErr] = useState('')
  const [q, setQ] = useState('')
  const perf = useMemo(() => buildPerf(s, students), [s, students])
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return (perf?.rows ?? students.map((x) => ({ s: x, attended: false, solved: 0, score: 0 }))).filter((r) => !t || r.s.name.toLowerCase().includes(t) || r.s.rollNo.toLowerCase().includes(t)) }, [perf, students, q])
  const fail = (r: { errors?: Record<string, string>; message?: string }) => toast(r.errors?._form ?? r.message ?? 'Something went wrong', { kind: 'error' })
  const st = s.status
  const missing = [!s.date && 'a date', (!s.startTime || !s.endTime) && 'start and end times', !s.participantIds.length && 'participants', !s.problems.length && 'problems'].filter(Boolean) as string[]
  const live = st === 'Live'

  const dup = () => start(async () => { const r = await duplicateSession(s.id); if (r.ok) toast(r.message ?? 'Duplicated', { action: { label: 'Edit copy', to: `/sessions/${r.code}/edit` } }); else fail(r) })
  const confirm = () => start(async () => {
    if (dlg === 'cancel') { const r = await cancelSession(s.id, reason); if (!r.ok) { if (r.errors.reason) setReasonErr(r.errors.reason); else { setDlg(null); fail(r) } return }; setDlg(null); toast('Session cancelled'); refresh(); return }
    if (dlg === 'end' && perf) {
      const r = await endLiveSessions([{ code: s.id, enrolled: students.length, joined: Math.round((perf.attendance / 100) * students.length), submissions: perf.subs, accepted: perf.accepted, completion: perf.completion, score: perf.score, accuracy: perf.accuracy, aiRate: perf.aiRate }])
      setDlg(null); if (r.ok) { toast(r.message ?? 'Session ended'); refresh() } else fail(r); return
    }
    const r = dlg === 'start' ? await startSession(s.id) : await deleteSession(s.id)
    setDlg(null)
    if (!r.ok) return fail(r)
    if (dlg === 'delete') { toast(r.message ?? 'Deleted'); nav('/sessions') } else { toast(r.message ?? 'Done', { action: { label: 'Monitor', to: '/monitoring' } }); refresh() }
  })

  const events = useMemo(() => {
    type Ev = { t: string; d: string; tm: string; note?: string; done: boolean }
    const h: Ev[] = s.history.map((x) => ({ t: x.event, d: x.at ? fmtDay(x.at.slice(0, 10), { month: 'short', day: 'numeric' }) : '', tm: x.at ? x.at.slice(11, 16) : '', note: x.note || undefined, done: true }))
    const out: Ev[] = [...h]
    if (st === 'Upcoming' || st === 'Draft') {
      if (s.date) out.push({ t: 'Scheduled start', d: fmtDay(s.date, { month: 'short', day: 'numeric' }), tm: s.startTime, note: st === 'Upcoming' ? `Starts in ${fmtIn(inSec)}` : 'Not yet scheduled', done: false })
      if (s.endTime) out.push({ t: 'Scheduled end', d: fmtDay(s.date, { month: 'short', day: 'numeric' }), tm: s.endTime, note: undefined, done: false })
    }
    if (live) out.push({ t: 'Scheduled end', d: fmtDay(s.date, { month: 'short', day: 'numeric' }), tm: s.endTime, note: undefined, done: false })
    return out
  }, [s, st, live, inSec])

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {live && <><Button v="primary" icon={<Radio size={14} />} onClick={() => nav('/monitoring')}>Open monitoring</Button><Button icon={<Square size={12} fill="currentColor" />} className="border-err/30 text-err hover:bg-errsoft hover:text-err" onClick={() => setDlg('end')}>End session</Button></>}
      {st === 'Upcoming' && <><Button v="primary" icon={<Play size={14} />} onClick={() => setDlg('start')}>Start now</Button><Button icon={<Pencil size={14} />} onClick={() => nav(`/sessions/${s.id}/edit`)}>Edit</Button></>}
      {st === 'Draft' && <Button v="primary" icon={<Pencil size={14} />} onClick={() => nav(`/sessions/${s.id}/edit`)}>Edit draft</Button>}
      {st !== 'Live' && <Button icon={<Copy size={14} />} onClick={dup} disabled={pending}>Duplicate</Button>}
      {st === 'Upcoming' && <Button icon={<XCircle size={14} />} onClick={() => { setReason(''); setReasonErr(''); setDlg('cancel') }}>Cancel session</Button>}
      {(st === 'Draft' || st === 'Cancelled') && <Button icon={<Trash2 size={14} />} className="text-err hover:text-err" onClick={() => setDlg('delete')}>Delete</Button>}
    </div>
  )

  const showPerf = !!perf
  const att = list.filter((r) => r.attended).length
  const buckets = useMemo(() => { const b = [0, 0, 0, 0, 0]; (perf?.rows ?? []).filter((r) => r.attended).forEach((r) => { b[Math.min(4, Math.floor(r.score / 20))]++ }); return b }, [perf])
  const bMax = Math.max(1, ...buckets)
  const aiLabel = catalog.sessionAiModes.find((x) => x.v === s.settings.ai)?.t ?? s.settings.ai

  return (
    <Page className="space-y-6">
      <div>
        <Link href="/sessions" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink"><ArrowLeft size={13} />Lab Sessions</Link>
        <header className="mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><SessionStatusBadge s={st} /><span className="eyebrow">{s.id}</span></div>
            <h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">{s.title}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5"><FlaskConical size={13} className="text-faint" />{s.subject}</span>
              <span className="inline-flex items-center gap-1.5"><GraduationCap size={13} className="text-faint" />{cohortOf(s)}</span>
              <span className="inline-flex items-center gap-1.5"><CalendarClock size={13} className="text-faint" />{s.date ? `${fmtDay(s.date, { weekday: 'short', month: 'short', day: 'numeric' })}, ${timeRange(s)}` : 'Not scheduled'}</span>
              <span className="inline-flex items-center gap-1.5"><Users size={13} className="text-faint" />{students.length} students</span>
            </p>
          </div>
          {actions}
        </header>
      </div>

      {st === 'Cancelled' && <div role="alert" className="flex items-start gap-3 rounded-card border border-err/25 bg-errsoft px-4 py-3 text-[13px]"><XCircle size={16} className="mt-0.5 shrink-0 text-err" /><div><div className="font-medium text-err">This session was cancelled</div><p className="mt-0.5 text-ink2">{s.cancelReason || 'No reason was recorded.'}</p></div></div>}
      {st === 'Draft' && missing.length > 0 && <div className="flex items-start gap-3 rounded-card border border-warn/25 bg-warnsoft px-4 py-3 text-[13px]"><Info size={16} className="mt-0.5 shrink-0 text-warn" /><div><div className="font-medium text-warn">Not ready to schedule</div><p className="mt-0.5 text-ink2">Still needs {missing.join(', ')}.</p></div></div>}
      {live && <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-ok/25 bg-oksoft px-4 py-3 text-[13px]"><span className="flex items-center gap-2 text-ink2"><Radio size={15} className="text-ok" /><span><span className="font-medium text-ok">Running now.</span> Figures below are a snapshot of simulated live telemetry. Open monitoring for the real-time view.</span></span><Button size="sm" onClick={() => nav('/monitoring')}>Open monitoring</Button></div>}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        {showPerf && perf ? <>
          <Stat label="Attendance" value={perf.attendance} unit="%" sub={`${Math.round((perf.attendance / 100) * students.length)} of ${students.length} joined`} />
          <Stat label="Average score" value={perf.score} unit="%" sub={`of ${s.totalMarks} marks`} />
          <Stat label="Completion" value={perf.completion} unit="%" sub="problems solved across the class" />
          <Stat label="Submissions" value={perf.subs} sub={`${perf.accepted} accepted · ${perf.accuracy}%`} />
          <Stat label="AI use rate" value={perf.aiRate} unit="%" sub="problems with a recorded request" />
        </> : <>
          <Stat label={st === 'Upcoming' ? 'Starts in' : 'Status'} value={st === 'Upcoming' ? fmtIn(inSec) : st} sub={s.date ? fmtDay(s.date, { weekday: 'long', month: 'short', day: 'numeric' }) : 'No date set'} />
          <Stat label="Participants" value={students.length} sub={cohortOf(s)} />
          <Stat label="Problems" value={s.problems.length} sub={`${s.totalMarks} marks in total`} />
          <Stat label="Duration" value={durationText(s)} sub={timeRange(s)} />
          <Stat label="Languages" value={s.settings.lockLanguages ? 'Locked' : 'Open'} sub={s.settings.lockLanguages ? 'Students use each problem’s languages' : 'Students pick any supported language'} />
        </>}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card pad="p-0" aria-labelledby="sd-problems">
            <div className="px-5 pt-5"><SectionHead className="mb-3" eyebrow="Assigned" title={<span id="sd-problems">Problems · {s.problems.length}</span>} right={<span className="num text-[12px] text-muted">{s.totalMarks} marks</span>} /></div>
            {s.problems.length === 0 ? <EmptyState icon={<FlaskConical size={18} />} title="No problems assigned" text="Edit the session to choose problems from the library." action={(st === 'Draft' || st === 'Upcoming') ? <Button onClick={() => nav(`/sessions/${s.id}/edit`)}>Choose problems</Button> : undefined} /> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-[13px]"><thead><tr className="border-y border-line bg-sunken/60 text-left"><th scope="col" className="eyebrow w-10 py-2 pl-5 font-medium">#</th><th scope="col" className="eyebrow px-3 py-2 font-medium">Problem</th><th scope="col" className="eyebrow px-3 py-2 font-medium">Difficulty</th><th scope="col" className="eyebrow px-3 py-2 text-right font-medium">Marks</th><th scope="col" className="eyebrow px-3 py-2 text-right font-medium">Tests</th>{showPerf && <th scope="col" className="eyebrow py-2 pl-3 pr-5 font-medium">Solved</th>}</tr></thead>
                <tbody>{s.problems.map((p, i) => (
                  <tr key={p.id} className="border-b border-line last:border-0"><td className="num py-2.5 pl-5 text-faint">{i + 1}</td>
                    <td className="px-3 py-2.5"><Link href={`/problems/${p.id}`} className="font-medium hover:text-brandink">{p.title}</Link><div className="text-[11.5px] text-muted"><span className="font-mono text-faint">{p.id}</span> · {p.topic}</div></td>
                    <td className="px-3 py-2.5"><Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge></td>
                    <td className="num px-3 py-2.5 text-right">{p.marks}</td><td className="num px-3 py-2.5 text-right text-muted">{p.tests}</td>
                    {showPerf && perf && <td className="py-2.5 pl-3 pr-5"><div className="flex items-center gap-2"><ProgressBar className="w-24" value={perf.perProblem[i] ?? 0} tone={(perf.perProblem[i] ?? 0) >= 60 ? 'ok' : 'brand'} /><span className="num w-9 text-[12px] text-muted">{perf.perProblem[i] ?? 0}%</span></div></td>}
                  </tr>))}</tbody></table></div>)}
          </Card>

          {showPerf && perf && (
            <Card aria-labelledby="sd-perf">
              <SectionHead eyebrow="Performance" title={<span id="sd-perf">Score distribution</span>} right={<span className="num text-[12px] text-muted">{att} attended</span>} />
              <ul className="space-y-2" aria-label="Students per score band">{['0–19%', '20–39%', '40–59%', '60–79%', '80–100%'].map((l, i) => (
                <li key={l} className="flex items-center gap-3 text-[12.5px]"><span className="num w-16 shrink-0 text-muted">{l}</span><div className="h-5 flex-1 overflow-hidden rounded bg-sunken"><div className={cn('h-full rounded transition-[width] duration-500', i >= 3 ? 'bg-ok/70' : i === 2 ? 'bg-brand/60' : 'bg-warn/60')} style={{ width: `${(buckets[i] / bMax) * 100}%` }} /></div><span className="num w-8 shrink-0 text-right font-medium">{buckets[i]}</span></li>))}</ul>
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4"><div><dt className="text-[12px] text-muted">Submissions</dt><dd className="num mt-0.5 text-[17px] font-semibold">{perf.subs}</dd></div><div><dt className="text-[12px] text-muted">Accepted</dt><dd className="num mt-0.5 text-[17px] font-semibold">{perf.accepted}</dd></div><div><dt className="text-[12px] text-muted">Acceptance</dt><dd className="num mt-0.5 text-[17px] font-semibold">{perf.accuracy}%</dd></div><div><dt className="text-[12px] text-muted">Avg submissions each</dt><dd className="num mt-0.5 text-[17px] font-semibold">{perf.avgAttempts}</dd></div></dl>
              {st === 'Completed' && <p className="mt-4 text-[11.5px] leading-relaxed text-faint">Class totals were recorded when the session ended. Per-student scores and per-problem rates are spread from those totals for this prototype.</p>}
            </Card>)}

          <Card pad="p-0" aria-labelledby="sd-people">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5"><SectionHead className="mb-0" eyebrow="Roster" title={<span id="sd-people">Participants · {students.length}</span>} />
              <label className="relative block w-full sm:w-56"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><span className="sr-only">Search participants</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or roll number" className={cn(inputCls(), 'h-8 pl-8')} /></label></div>
            {students.length === 0 ? <EmptyState icon={<Users size={18} />} title="No participants" text="Add students from the cohort when you edit the session." /> : (
              <div className="mt-3 max-h-[440px] overflow-auto border-t border-line"><table className="w-full min-w-[520px] border-separate border-spacing-0 text-[13px]">
                <thead><tr>{['Student', 'Roll no.', ...(showPerf ? ['Attendance', 'Solved', 'Score'] : [])].map((h, i) => <th key={h} scope="col" className={cn('eyebrow sticky top-0 border-b border-line bg-surface px-3 py-2 text-left font-medium', i === 0 && 'pl-5')}>{h}</th>)}</tr></thead>
                <tbody>{list.map((r) => (
                  <tr key={r.s.id} className="hover:bg-hover/60"><td className="border-b border-line py-2 pl-5 pr-3 font-medium">{r.s.name}</td><td className="border-b border-line px-3 py-2 font-mono text-[12px] text-muted">{r.s.rollNo}</td>
                    {showPerf && <><td className="border-b border-line px-3 py-2">{r.attended ? <span className="inline-flex items-center gap-1 text-ok"><Check size={13} />Present</span> : <span className="inline-flex items-center gap-1 text-faint"><Circle size={11} />Absent</span>}</td>
                      <td className="num border-b border-line px-3 py-2">{r.attended ? <>{r.solved}<span className="text-faint">/{s.problems.length}</span></> : <span className="text-faint">–</span>}</td>
                      <td className="num border-b border-line px-3 py-2">{r.attended ? `${r.score}%` : <span className="text-faint">–</span>}</td></>}
                  </tr>))}</tbody></table>
                {list.length === 0 && <p className="px-5 py-8 text-center text-[13px] text-muted">No participants match “{q}”.</p>}</div>)}
          </Card>
        </div>

        <aside className="min-w-0 space-y-5 xl:sticky xl:top-5">
          <Card aria-labelledby="sd-timeline">
            <SectionHead eyebrow="History" title={<span id="sd-timeline">Timeline</span>} />
            <ol className="relative space-y-4 pl-5 before:absolute before:bottom-1 before:left-[5px] before:top-1.5 before:w-px before:bg-line">
              {events.map((e, i) => (
                <li key={i} className="relative"><span className={cn('absolute -left-5 top-[5px] size-[11px] rounded-full border-2 border-surface', e.done ? 'bg-brand' : 'bg-line2')} />
                  <div className="flex items-baseline justify-between gap-2"><span className={cn('text-[13px] font-medium', !e.done && 'text-muted')}>{e.t}</span><span className="num shrink-0 text-[11.5px] text-faint">{e.d}{e.tm && ` · ${e.tm}${e.done ? ' UTC' : ''}`}</span></div>
                  {e.note && <p className="mt-0.5 text-[12px] text-muted">{e.note}</p>}</li>))}
              {events.length === 0 && <li className="text-[13px] text-muted">No events yet.</li>}
            </ol>
          </Card>
          <Card aria-labelledby="sd-settings">
            <SectionHead className="mb-1" eyebrow="Rules" title={<span id="sd-settings">Session settings</span>} />
            <dl className="divide-y divide-line">
              <Dl k="Late submissions">{catalog.lateRules.find((x) => x.v === s.settings.lateRule)?.t ?? s.settings.lateRule}</Dl>
              <Dl k="Auto-submit at end">{s.settings.autoSubmit ? 'On' : 'Off'}</Dl>
              <Dl k="AI assistant">{aiLabel}{s.settings.ai === 'limited' && <span className="block text-[12px] text-muted">{s.settings.aiLimit} requests per problem</span>}</Dl>
              <Dl k="Results">{catalog.resultVisibility.find((x) => x.v === s.settings.results)?.t ?? s.settings.results}</Dl>
              <Dl k="Leaderboard">{s.settings.showLeaderboard ? 'Shown to students' : 'Hidden'}</Dl>
            </dl>
          </Card>
          <Card aria-labelledby="sd-info">
            <SectionHead className="mb-1" eyebrow="Details" title={<span id="sd-info">About</span>} />
            <dl className="divide-y divide-line"><Dl k="Teacher">{s.teacher}</Dl><Dl k="Academic year">{s.academicYear}</Dl><Dl k="Cohort">{cohortOf(s)}</Dl><Dl k="Duration">{durationText(s)}</Dl><Dl k="Created">{fmtDay(s.createdAt.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' })}</Dl></dl>
          </Card>
        </aside>
      </div>

      <Modal open={dlg === 'start'} onClose={() => setDlg(null)} title="Start this session now?" description="Students in the group can join immediately."
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Not yet</Button><Button v="primary" icon={<Play size={14} />} disabled={pending} onClick={confirm}>Start session</Button></>}>
        <p>“{s.title}” for {cohortOf(s)} goes live with today’s date and the current time as its start. The scheduled duration is kept.</p>
      </Modal>
      <Modal open={dlg === 'end'} onClose={() => !pending && setDlg(null)} title="End this session now?" description="This closes the lab for every student."
        footer={<><Button onClick={() => setDlg(null)} data-autofocus disabled={pending}>Keep running</Button><Button v="primary" className="!bg-err" icon={<Square size={12} fill="currentColor" />} disabled={pending} onClick={confirm}>End session</Button></>}>
        <p>{s.settings.autoSubmit ? 'Work in progress is submitted automatically.' : 'Work in progress is not submitted.'} Results are recorded from the latest simulated telemetry snapshot.</p>
      </Modal>
      <Modal open={dlg === 'cancel'} onClose={() => setDlg(null)} title="Cancel this session?" description="Participants will see the session as cancelled. This can’t be undone."
        footer={<><Button onClick={() => setDlg(null)}>Keep session</Button><Button v="primary" className="!bg-err" disabled={pending} onClick={confirm}>Cancel session</Button></>}>
        <Field label="Reason" htmlFor="sd-cancel-reason" error={reasonErr} required><Textarea id="sd-cancel-reason" data-autofocus rows={3} value={reason} error={!!reasonErr} onChange={(e) => { setReason(e.target.value); setReasonErr('') }} placeholder="e.g. Lab room unavailable" /></Field>
      </Modal>
      <Modal open={dlg === 'delete'} onClose={() => setDlg(null)} title="Delete this session?" description={`“${s.title}” will be permanently removed.`}
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Cancel</Button><Button v="primary" className="!bg-err" disabled={pending} onClick={confirm}>Delete</Button></>}>
        <p>Only drafts and cancelled sessions can be deleted. Completed sessions are kept for reporting.</p>
      </Modal>
    </Page>
  )
}
