'use client'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { AlertTriangle, CalendarClock, FlaskConical, GraduationCap, Info, Pause, Play, Plus, Radio, Square, Users } from 'lucide-react'
import { endLiveSessions, extendSessions } from '@/services/sessions/actions'
import { classStats, stuStats, tickSim, warmSim, type ReviewStatus, type Sim, type SimProblem, type SimStudent } from '@/services/sessions/mock/live-sim'
import { toMin } from '@/lib/session-validation'
import { useApp } from '@/lib/store'
import { Modal, useMounted } from './forms'
import { Matrix, Feed } from './MonitoringMatrix'
import { CellDrawer } from './MonitoringDrawer'
import { ProblemsPanel, ReviewPanel, StudentsPanel } from './MonitoringPanels'
import { rkey, useStored } from './monitor-bits'
import { Badge, Button, Card, EmptyState, LiveDot, ProgressBar, Popover, Segmented, Skeleton, Tip, cn } from './ui'
import type { LiveProblem, LiveRosterEntry, LiveSessionInfo, NextSession } from '@/services/sessions/types'

const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const clock = (s: number) => { const p = (n: number) => String(n).padStart(2, '0'); return { h: p(Math.floor(s / 3600)), m: p(Math.floor((s % 3600) / 60)), s: p(s % 60) } }

/** Briefly reports how a number moved, so changes are visible without watching every tile. */
function useDelta(v: number) {
  const prev = useRef(v)
  const [d, setD] = useState({ n: 0, k: 0 })
  useEffect(() => {
    if (v === prev.current) return
    const diff = v - prev.current; prev.current = v
    setD((x) => ({ n: diff, k: x.k + 1 }))
    const t = setTimeout(() => setD((x) => ({ ...x, n: 0 })), 3200)
    return () => clearTimeout(t)
  }, [v])
  return d
}
function Metric({ label, v, text, unit, sub, tone, bar, info, deltaOn = true, className }: { label: string; v: number; text?: string; unit?: string; sub?: React.ReactNode; tone?: 'ai' | 'warn' | 'ok'; bar?: number; info?: string; deltaOn?: boolean; className?: string }) {
  const d = useDelta(v)
  return (
    <Card pad="px-3.5 py-3" className={cn('relative min-w-0', className)} role="group" aria-label={label}>
      {d.k > 0 && <span key={d.k} className="row-flash pointer-events-none absolute inset-0 rounded-card" />}
      <div className="relative flex items-center justify-between gap-1"><span className="truncate text-[11.5px] text-muted">{label}</span>{info && <Tip text={info}><span className="text-faint hover:text-muted"><Info size={12} aria-label={info} /></span></Tip>}</div>
      <div className="relative mt-1.5 flex items-baseline gap-1.5">
        <span className={cn('num text-[24px] font-semibold leading-none tracking-[-0.02em]', tone === 'ai' && 'text-ai', tone === 'warn' && v > 0 && 'text-warn')}>{text ?? v}</span>
        {unit && <span className="num text-[11.5px] text-muted">{unit}</span>}
        {deltaOn && d.n !== 0 && <span className={cn('num ml-auto rounded px-1 text-[11px] font-medium', d.n > 0 ? (tone === 'ai' ? 'bg-aisoft text-ai' : tone === 'warn' ? 'bg-warnsoft text-warn' : 'bg-oksoft text-ok') : 'bg-sunken text-muted')}>{d.n > 0 ? '+' : '−'}{Math.abs(d.n)}</span>}
      </div>
      <div className="relative mt-2 min-h-[14px] truncate text-[11.5px] text-muted">{bar !== undefined ? <ProgressBar value={bar} tone={tone === 'ai' ? 'ai' : tone === 'warn' ? 'warn' : 'brand'} /> : sub}</div>
    </Card>
  )
}

const TABS = ['Students', 'Problems', 'AI & review'] as const
export function Monitoring({ sessions, problems, students }: { sessions: LiveSessionInfo[]; problems: LiveProblem[]; students: LiveRosterEntry[] }) {
  const { nav, toast } = useApp()
  const codes = sessions.map((s) => s.code).join('+')
  // The first view already has a few minutes of activity, so the feed and matrix aren't empty on arrival.
  const [sim, setSim] = useState<Sim>(() => warmSim(students, problems))
  const [paused, setPaused] = useState(false), [speed, setSpeed] = useState<'1' | '2' | '4'>('1')
  const [scope, setScope] = useState('all')
  const [tab, setTab] = useState<(typeof TABS)[number]>('Students')
  const [rem, setRem] = useState<Record<string, number>>(() => Object.fromEntries(sessions.map((s) => [s.code, s.remainingSec])))
  const [ext, setExt] = useState<Record<string, number>>({})
  const [sel, setSel] = useState<{ sid: string; pi: number } | null>(null)
  const [endOpen, setEndOpen] = useState(false)
  const [pending, start] = useTransition()
  const [notes, setNotes] = useStored<Record<string, string>>('lc-notes:' + codes, {})
  const [rNotes, setRNotes] = useStored<Record<string, string>>('lc-rnotes:' + codes, {})
  const [rStatus, setRStatus] = useStored<Record<string, ReviewStatus>>('lc-rstatus:' + codes, {})
  const simRef = useRef(sim); simRef.current = sim
  // The matrix and tables are large and fully client-driven, so they render after mount instead of bloating the server HTML.
  const mounted = useMounted()

  useEffect(() => { const t = setInterval(() => setRem((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.max(0, v - 1)]))), 1000); return () => clearInterval(t) }, [])
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => { const n = 1 + (Math.random() < 0.55 ? 1 : 0) + (speed === '4' ? 1 : 0); setSim((s) => tickSim(s, problems, 8 * Number(speed), n)) }, 2200)
    return () => clearInterval(t)
  }, [paused, speed, problems])
  // Saved review decisions are re-applied on load and whenever a new item appears.
  useEffect(() => { setSim((s) => (s.reviews.some((r) => rStatus[rkey(r)] && rStatus[rkey(r)] !== r.status) ? { ...s, reviews: s.reviews.map((r) => (rStatus[rkey(r)] ? { ...r, status: rStatus[rkey(r)] } : r)) } : s)) }, [rStatus, sim.reviews.length])

  const inScope = scope === 'all' ? sessions : sessions.filter((s) => s.code === scope)
  const scoped = useMemo(() => (scope === 'all' ? sim.students : sim.students.filter((s) => s.session === scope)), [sim.students, scope])
  const cs = useMemo(() => classStats(sim, scoped, problems), [sim, scoped, problems])
  const ref = inScope[0]
  const remaining = Math.min(...inScope.map((s) => rem[s.code] ?? 0))
  const extMin = Math.min(...inScope.map((s) => ext[s.code] ?? 0))
  const total = Math.max(1, (ref.durationMin + extMin) * 60), elapsed = Math.min(100, Math.max(0, ((total - remaining) / total) * 100))
  const startMin = toMin(ref.startTime) ?? 0
  const endLabel = hhmm(Math.min(...inScope.map((s) => (toMin(s.endTime) ?? 0) + (ext[s.code] ?? 0))))
  const ck = clock(remaining), low = remaining <= 600
  const groups = [...new Set(sessions.map((s) => s.group))]
  const maxMarks = problems.reduce((a, p) => a + p.marks, 0)

  const open = useCallback((sid: string, pi?: number) => {
    const s = simRef.current.students.find((x) => x.id === sid)
    const cur = s ? stuStats(s, problems, simRef.current.t).current : 0
    setSel({ sid, pi: pi ?? (cur >= 0 ? cur : 0) })
  }, [problems])
  const setStatus = (id: string, st: ReviewStatus) => {
    const r = sim.reviews.find((x) => x.id === id); if (!r) return
    setRStatus((m) => ({ ...m, [rkey(r)]: st }))
    setSim((s) => ({ ...s, reviews: s.reviews.map((x) => (x.id === id ? { ...x, status: st } : x)) }))
    if (st === 'Resolved' || st === 'Dismissed') toast(st === 'Resolved' ? 'Marked as resolved' : 'Flag dismissed', { action: { label: 'Undo', run: () => { setRStatus((m) => ({ ...m, [rkey(r)]: r.status })); setSim((s) => ({ ...s, reviews: s.reviews.map((x) => (x.id === id ? { ...x, status: r.status } : x)) })) } } })
  }

  const extend = (minutes: number, close: () => void) => {
    close()
    start(async () => {
      const res = await extendSessions(inScope.map((s) => ({ code: s.code, minutes, remainingSec: rem[s.code] ?? 0 })))
      if (!res.ok) return toast(res.errors._form ?? res.message ?? 'Could not extend the session', { kind: 'error' })
      setRem((r) => ({ ...r, ...Object.fromEntries(inScope.map((s) => [s.code, (r[s.code] ?? 0) + minutes * 60])) }))
      setExt((e) => ({ ...e, ...Object.fromEntries(inScope.map((s) => [s.code, (e[s.code] ?? 0) + minutes])) }))
      toast(`Extended by ${minutes} minutes. New end time ${hhmm(Math.min(...inScope.map((s) => (toMin(s.endTime) ?? 0) + (ext[s.code] ?? 0))) + minutes)}`)
    })
  }
  const midAttempt = scoped.filter((s) => s.online && s.cells.some((c) => c.st === 'T' || c.st === 'W')).length
  const end = () => start(async () => {
    const snaps = inScope.map((s) => { const c = classStats(sim, sim.students.filter((x) => x.session === s.code), problems); return { code: s.code, enrolled: c.enrolled, joined: c.joined, submissions: c.submissions, accepted: c.accepted, completion: c.completion, score: c.score, accuracy: c.accuracy, aiRate: c.aiRate } })
    const res = await endLiveSessions(snaps)
    if (!res.ok) { setEndOpen(false); return toast(res.errors._form ?? res.message ?? 'Could not end the session', { kind: 'error' }) }
    toast(res.message, { action: { label: 'View sessions', to: '/sessions' } })
    nav('/sessions')
  })

  const sessionNames = inScope.map((s) => `${s.code} · ${s.group}`).join(' and ')
  return (
    <div className="rise mx-auto w-full max-w-[1440px] space-y-4 px-4 py-6 sm:px-6">
      <Card pad="p-0" className="overflow-hidden" aria-labelledby="mon-title">
        <div className="grid lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('inline-flex items-center gap-1.5 rounded-md px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide', remaining > 0 ? 'bg-oksoft text-ok' : 'bg-warnsoft text-warn')}>{remaining > 0 ? <><LiveDot />Live</> : 'Time is up'}</span>
              <span className="eyebrow">{sessionNames}</span>
              <Tip text="Roster and problems come from your sessions. Submissions, activity and AI events on this page are generated for the prototype and are not stored."><Badge tone="neutral" className="cursor-help"><Info size={11} />Simulated data</Badge></Tip>
            </div>
            <h1 id="mon-title" className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em]">{ref.title}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5"><FlaskConical size={13} className="text-faint" />{ref.subject}</span>
              <span className="inline-flex items-center gap-1.5"><GraduationCap size={13} className="text-faint" />{ref.branch} · {ref.semester}</span>
              <span className="inline-flex items-center gap-1.5"><Users size={13} className="text-faint" />{inScope.length > 1 ? `Groups ${groups.join(' + ')}` : `Group ${ref.group}`}</span>
              <span className="num inline-flex items-center gap-1.5"><CalendarClock size={13} className="text-faint" />{ref.startTime}–{endLabel}</span>
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
              {sessions.length > 1 && <Segmented label="Group" value={scope} onChange={setScope} options={[{ value: 'all', label: `All groups · ${students.length}` }, ...sessions.map((s) => ({ value: s.code, label: `${s.group} · ${students.filter((x) => x.session === s.code).length}` }))]} />}
              <div className="flex items-center gap-2">
                <Button size="sm" icon={paused ? <Play size={12} /> : <Pause size={12} />} onClick={() => setPaused((p) => !p)} aria-pressed={paused}>{paused ? 'Resume updates' : 'Pause updates'}</Button>
                <Segmented label="Simulation speed" value={speed} onChange={setSpeed} options={[{ value: '1', label: '1×' }, { value: '2', label: '2×' }, { value: '4', label: '4×' }]} />
              </div>
            </div>
          </div>
          <div className="dotgrid flex flex-col justify-between gap-5 border-t border-line bg-sunken/60 p-5 sm:p-6 lg:border-l lg:border-t-0">
            <div>
              <div className="eyebrow">Time remaining</div>
              <div className={cn('num mt-2 font-mono text-[42px] font-medium leading-none tracking-[-0.04em]', low && remaining > 0 && 'text-warn', remaining === 0 && 'text-err')} role="timer" aria-label={`${ck.h} hours ${ck.m} minutes ${ck.s} seconds remaining`}>{ck.h}<span className="text-faint">:</span>{ck.m}<span className="text-faint">:</span><span className={low ? '' : 'text-muted'}>{ck.s}</span></div>
              <div className="mt-4">
                <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className={cn('h-full rounded-full transition-[width] duration-1000 ease-linear', low ? 'bg-warn' : 'bg-brand')} style={{ width: elapsed + '%' }} /></div>
                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-faint">{[0, 0.5, 1].map((f) => <span key={f}>{hhmm(startMin + Math.round(f * (ref.durationMin + extMin)))}</span>)}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <Popover align="right" className="w-44 p-1" trigger={({ toggle, open: o }) => <Button className="flex-1" icon={<Plus size={14} />} onClick={toggle} aria-expanded={o} aria-haspopup="menu" disabled={pending}>Extend</Button>}>
                {(close) => <div role="menu" aria-label="Extend by">{[5, 10, 15, 30].map((m) => <button key={m} role="menuitem" onClick={() => extend(m, close)} className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] text-ink2 hover:bg-hover">Add {m} minutes<span className="num text-[11px] text-faint">+{m}m</span></button>)}</div>}
              </Popover>
              <Button className="flex-1 border-err/30 text-err hover:bg-errsoft hover:text-err" icon={<Square size={12} fill="currentColor" />} onClick={() => setEndOpen(true)} disabled={pending}>End session</Button>
            </div>
          </div>
        </div>
      </Card>

      <section aria-label="Class metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-[repeat(20,minmax(0,1fr))] 2xl:grid-cols-9">
        {([
          { label: 'Enrolled', v: cs.enrolled, sub: `${cs.joined} have joined`, deltaOn: false },
          { label: 'Online now', v: cs.online, unit: `/ ${cs.enrolled}`, bar: cs.enrolled ? (cs.online / cs.enrolled) * 100 : 0, tone: 'ok' },
          { label: 'Attendance', v: cs.joined, text: `${cs.enrolled ? Math.round((cs.joined / cs.enrolled) * 100) : 0}`, unit: '%', sub: `${cs.enrolled - cs.joined} not joined` },
          { label: 'Submissions', v: cs.submissions, sub: `${cs.recent} in the last minute` },
          { label: 'Accepted', v: cs.accepted, unit: `${cs.accuracy}%`, sub: 'of submissions' },
          { label: 'Avg problems solved', v: Math.round(cs.avgSolved * 10), text: cs.avgSolved.toFixed(1), unit: `/ ${problems.length}`, bar: (cs.avgSolved / problems.length) * 100, deltaOn: false },
          { label: 'Completed all', v: cs.completedAll, unit: `/ ${cs.enrolled}`, sub: `${cs.enrolled ? Math.round((cs.completedAll / cs.enrolled) * 100) : 0}% of the class` },
          { label: 'AI requests', v: cs.ai, tone: 'ai', unit: 'recorded', info: `Requests made through LabCode’s assistant. ${cs.aiRate}% use rate: share of attempted problems with at least one recorded request.`, sub: `${cs.aiRate}% use rate` },
          { label: 'Awaiting review', v: cs.review, tone: 'warn', sub: cs.review ? <button onClick={() => setTab('AI & review')} className="font-medium text-brandink hover:underline">Open queue</button> : 'Queue is clear' },
        ] as const).map((m, i) => <Metric key={m.label} {...m} className={cn('max-sm:last:col-span-2', i < 5 ? 'xl:col-span-4' : 'xl:col-span-5', '2xl:col-span-1')} />)}
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        {mounted ? <Matrix sim={sim} problems={problems} students={scoped} open={open} showGroup={scope === 'all' && sessions.length > 1} /> : <Skeleton className="h-[640px] rounded-card" />}
        {mounted ? <Feed sim={sim} problems={problems} students={scoped} open={open} paused={paused} /> : <Skeleton className="h-[640px] rounded-card" />}
      </div>

      <Card pad="p-0" aria-label="Detail panels">
        <div className="flex items-center gap-1 border-b border-line px-3" role="tablist" aria-label="Detail view">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('relative flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium transition-colors', tab === t ? 'text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand' : 'text-muted hover:text-ink')}>
              {t}{t === 'AI & review' && cs.review > 0 && <span className="num rounded-full bg-warnsoft px-1.5 text-[11px] text-warn">{cs.review}</span>}
            </button>))}
          <span className="ml-auto hidden pr-2 text-[12px] text-muted sm:block">{tab === 'Students' ? 'Click a student for details' : tab === 'Problems' ? 'Totals update with the class' : 'Flags never change marks'}</span>
        </div>
        {!mounted && <Skeleton className="m-4 h-64" />}
        {mounted && tab === 'Students' && <StudentsPanel sim={sim} problems={problems} students={scoped} open={open} showGroup={scope === 'all' && sessions.length > 1} />}
        {mounted && tab === 'Problems' && <ProblemsPanel sim={sim} problems={problems} students={scoped} all={scope === 'all'} />}
        {mounted && tab === 'AI & review' && <ReviewPanel sim={sim} problems={problems} students={scoped} notes={rNotes} setNote={(k, v) => setRNotes((m) => ({ ...m, [k]: v }))} setStatus={setStatus} open={open} />}
      </Card>

      <p className="flex items-start gap-2 px-1 text-[11.5px] leading-relaxed text-faint"><Radio size={12} className="mt-0.5 shrink-0" />Prototype telemetry: the roster and problems are real session data. Progress, activity, recorded AI requests and review flags are simulated in your browser and are not saved. Teacher notes and review decisions stay on this device.</p>

      {sel && <CellDrawer sim={sim} problems={problems} sid={sel.sid} pi={sel.pi} onPi={(pi) => setSel({ sid: sel.sid, pi })} onClose={() => setSel(null)} note={notes[`${sel.sid}:${sel.pi}`] ?? ''} onNote={(v) => setNotes((m) => ({ ...m, [`${sel.sid}:${sel.pi}`]: v }))} />}

      <Modal open={endOpen} onClose={() => !pending && setEndOpen(false)} title={`End ${inScope.length > 1 ? 'both sessions' : 'this session'} now?`} description={`${sessionNames}. This closes the lab for ${scoped.length} students.`}
        footer={<><Button onClick={() => setEndOpen(false)} disabled={pending} data-autofocus>Keep running</Button><Button v="primary" className="!bg-err" icon={<Square size={12} fill="currentColor" />} onClick={end} disabled={pending}>{pending ? 'Ending…' : 'End session'}</Button></>}>
        <ul className="space-y-2.5">
          <li className="flex gap-2.5"><Users size={15} className="mt-0.5 shrink-0 text-faint" /><span>{cs.online} students are online and {midAttempt} are in the middle of a problem.</span></li>
          <li className="flex gap-2.5"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-warn" /><span>{ref.autoSubmit ? 'Work in progress will be submitted automatically.' : 'Work in progress will not be submitted. Students lose unsubmitted code.'}</span></li>
          <li className="flex gap-2.5"><Info size={15} className="mt-0.5 shrink-0 text-faint" /><span>Final results ({cs.completion}% completion, {cs.score}% average score of {maxMarks} marks) are recorded from the simulated numbers on this page. {cs.review > 0 && `${cs.review} flag${cs.review > 1 ? 's' : ''} will stay unreviewed.`}</span></li>
        </ul>
      </Modal>
    </div>
  )
}

export function NoLiveSession({ next }: { next?: NextSession | null }) {
  const { nav } = useApp()
  return (
    <div className="rise mx-auto w-full max-w-[720px] px-4 py-16 sm:px-6">
      <Card pad="p-2"><EmptyState icon={<Radio size={18} />} title="No lab is live right now" text={next ? `Next up: ${next.title} (${next.code}), ${next.when}. Monitoring opens as soon as a session starts.` : 'Start an upcoming session, or schedule a new one, and live monitoring will appear here.'} action={<Button v="primary" onClick={() => nav('/sessions')}>Go to Lab Sessions</Button>} /></Card>
    </div>
  )
}
