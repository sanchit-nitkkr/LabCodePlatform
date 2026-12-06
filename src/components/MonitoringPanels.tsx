'use client'
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown, Flag, Info, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { AI_LIMIT, ago, attemptsOfCell, failedTests, probStats, stuStats, testLabel, type FailKind, type Review, type ReviewStatus, type Sim, type SimProblem, type Stu } from '@/services/sessions/mock/live-sim'
import { inputCls, Textarea } from './forms'
import { Badge, Button, Card, diffTone, Dropdown, EmptyState, Popover, ProgressBar, Sparkline, cn } from './ui'
import { ACT_STYLE, CELLS, CELL_ORDER, activityOf, hasFlag, lastSeen, pLabel, rkey, statusTone, type Activity } from './monitor-bits'

type Open = (sid: string, pi?: number) => void
const opts = (a: readonly [string, string][]) => a.map(([value, label]) => ({ value, label }))

/* ───────── Students ───────── */
type SortKey = 'name' | 'solved' | 'score' | 'attempts' | 'accuracy' | 'time' | 'ai' | 'last'
const PROG = opts([['all', 'All'], ['none', 'Not started'], ['some', 'In progress'], ['done', 'Finished all']])
const SCORE = opts([['all', 'All'], ['hi', '80% or more'], ['mid', '50% to 79%'], ['lo', 'Under 50%']])
const ASSIST = opts([['all', 'All'], ['used', 'Used AI help'], ['none', 'No AI help'], ['limit', 'At the limit']])
const ACTIV = opts([['all', 'All'], ['online', 'Online'], ['idle', 'Idle 10+ min'], ['offline', 'Offline'], ['absent', 'Never joined']])

export function StudentsPanel({ sim, problems, students, open, showGroup }: { sim: Sim; problems: SimProblem[]; students: Stu[]; open: Open; showGroup: boolean }) {
  const [q, setQ] = useState(''), [prog, setProg] = useState('all'), [score, setScore] = useState('all'), [assist, setAssist] = useState('all'), [act, setAct] = useState('all')
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'score', dir: -1 })
  const P = problems.length, max = problems.reduce((a, p) => a + p.marks, 0)
  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase()
    const all = students.map((s) => ({ s, st: stuStats(s, problems, sim.t), a: activityOf(s, sim.t) }))
    const f = all.filter(({ s, st, a }) => {
      if (ql && !s.name.toLowerCase().includes(ql) && !s.roll.toLowerCase().includes(ql)) return false
      if (prog === 'none' && st.attempted > 0) return false
      if (prog === 'some' && (st.attempted === 0 || st.solved === P)) return false
      if (prog === 'done' && st.solved < P) return false
      const pc = (st.score / max) * 100
      if (score === 'hi' && pc < 80) return false
      if (score === 'mid' && (pc < 50 || pc >= 80)) return false
      if (score === 'lo' && pc >= 50) return false
      if (assist === 'used' && st.ai === 0) return false
      if (assist === 'none' && st.ai > 0) return false
      if (assist === 'limit' && !s.cells.some((c) => c.ai >= AI_LIMIT)) return false
      if (act !== 'all' && a !== (act as Activity)) return false
      return true
    })
    const v = (r: (typeof all)[number]) => ({ name: 0, solved: r.st.solved, score: r.st.score, attempts: r.st.attempts, accuracy: r.st.accuracy, time: r.st.mins, ai: r.st.ai, last: -r.s.last }[sort.k])
    return f.sort((x, y) => (sort.k === 'name' ? x.s.name.localeCompare(y.s.name) * sort.dir : (v(x) - v(y)) * sort.dir || x.s.roll.localeCompare(y.s.roll)))
  }, [students, problems, sim.t, q, prog, score, assist, act, sort, P, max])
  const head = (k: SortKey, label: string, cls = '') => (
    <th scope="col" aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className={cn('sticky top-0 z-10 border-b border-line bg-surface px-3 py-2 text-left', cls)}>
      <button onClick={() => setSort((s) => (s.k === k ? { k, dir: (-s.dir) as 1 | -1 } : { k, dir: k === 'name' ? 1 : -1 }))} className={cn('inline-flex items-center gap-1 text-[11.5px] font-medium hover:text-ink', sort.k === k ? 'text-ink' : 'text-muted')}>
        {label}{sort.k === k ? (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ChevronsUpDown size={11} className="text-faint" />}
      </button>
    </th>)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <div className="relative w-full sm:w-56"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input aria-label="Search students" className={cn(inputCls(), 'h-8 pl-8')} placeholder="Name or roll number" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Dropdown label="Progress" value={prog} options={PROG} onChange={setProg} width={170} />
        <Dropdown label="Score" value={score} options={SCORE} onChange={setScore} width={170} />
        <Dropdown label="AI help" value={assist} options={ASSIST} onChange={setAssist} width={170} />
        <Dropdown label="Activity" value={act} options={ACTIV} onChange={setAct} width={170} />
        <span className="num ml-auto text-[12px] text-muted" aria-live="polite">{rows.length} of {students.length}</span>
      </div>
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full min-w-[920px] border-separate border-spacing-0 text-[12.5px]">
          <thead><tr>{head('name', 'Student', 'pl-4')}<th scope="col" className="sticky top-0 z-10 border-b border-line bg-surface px-3 py-2 text-left text-[11.5px] font-medium text-muted">Status</th>{head('solved', 'Progress')}{head('score', 'Score')}{head('attempts', 'Attempts')}{head('accuracy', 'Accuracy')}{head('time', 'Time')}{head('ai', 'AI requests')}{head('last', 'Last active', 'pr-4')}</tr></thead>
          <tbody>
            {rows.map(({ s, st, a }) => (
              <tr key={s.id} className="group cursor-pointer" onClick={() => open(s.id)}>
                <td className="border-b border-line py-2 pl-4 pr-3 group-hover:bg-hover"><button onClick={(e) => { e.stopPropagation(); open(s.id) }} className="text-left"><span className="block font-medium text-ink hover:text-brandink">{s.name}</span><span className="font-mono text-[11px] text-faint">{s.roll}{showGroup && ` · ${s.group}`}</span></button></td>
                <td className="border-b border-line px-3 py-2 group-hover:bg-hover"><span className="inline-flex items-center gap-1.5 text-muted"><span className={cn('size-1.5 rounded-full', ACT_STYLE[a].dot)} />{ACT_STYLE[a].label}</span></td>
                <td className="border-b border-line px-3 py-2 group-hover:bg-hover"><div className="flex w-32 items-center gap-2"><ProgressBar value={(st.solved / P) * 100} tone={st.solved === P ? 'ok' : 'brand'} /><span className="num w-8 shrink-0 text-muted">{st.solved}/{P}</span></div></td>
                <td className="num border-b border-line px-3 py-2 group-hover:bg-hover"><span className="font-medium">{st.score}</span><span className="text-faint"> / {max}</span></td>
                <td className="num border-b border-line px-3 py-2 text-muted group-hover:bg-hover">{st.attempts}</td>
                <td className="num border-b border-line px-3 py-2 text-muted group-hover:bg-hover">{st.attempts ? `${st.accuracy}%` : '—'}</td>
                <td className="num border-b border-line px-3 py-2 text-muted group-hover:bg-hover">{st.mins ? `${st.mins} min` : '—'}</td>
                <td className="border-b border-line px-3 py-2 group-hover:bg-hover">{st.ai ? <span className="num inline-flex items-center gap-1 text-ai"><Sparkles size={11} />{st.ai}<span className="text-faint">on {st.aiProblems}</span></span> : <span className="text-faint">—</span>}</td>
                <td className="border-b border-line py-2 pl-3 pr-4 group-hover:bg-hover"><span className="inline-flex items-center gap-1.5 text-muted">{lastSeen(s, sim.t)}{hasFlag(sim, s.id) && <Flag size={11} className="text-warn" aria-label="Needs review" />}</span></td>
              </tr>))}
          </tbody>
        </table>
        {rows.length === 0 && <EmptyState icon={<Search size={18} />} title="No students match" text="Try clearing a filter or searching a different name." action={<Button size="sm" onClick={() => { setQ(''); setProg('all'); setScore('all'); setAssist('all'); setAct('all') }}>Clear filters</Button>} />}
      </div>
    </div>
  )
}

/* ───────── Problems ───────── */
const KIND_LABEL: Record<FailKind, string> = { wa: 'Wrong answer', ce: 'Compile error', re: 'Runtime error', tle: 'Time limit' }
export function ProblemsPanel({ sim, problems, students, all }: { sim: Sim; problems: SimProblem[]; students: Stu[]; all: boolean }) {
  const data = useMemo(() => problems.map((p, pi) => {
    const ps = probStats(students, pi, sim.t)
    let subs = 0
    const fails = new Map<number, number>()
    let failedSubs = 0
    for (const s of students) { const c = s.cells[pi]; subs += attemptsOfCell(c); c.kinds.forEach((k, ki) => { failedTests(s.id, pi, ki, p.tests, k).forEach((t) => fails.set(t, (fails.get(t) ?? 0) + 1)); if (k !== 'ce') failedSubs++ }) }
    const top = [...fails.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4)
    return { p, pi, ps, subs, top, failedSubs, acceptance: subs ? Math.round((ps.solved / subs) * 100) : 0 }
  }), [problems, students, sim.t])
  const n = Math.max(1, students.length)
  return (
    <ul className="divide-y divide-line">
      {data.map(({ p, pi, ps, subs, top, failedSubs, acceptance }) => {
        const topMax = Math.max(1, top[0]?.[1] ?? 1), kindTotal = Math.max(1, Object.values(ps.kinds).reduce((a, b) => a + b, 0))
        return (
          <li key={p.code} className="grid gap-x-8 gap-y-4 px-5 py-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-[11px] font-medium text-faint">{pLabel(pi)}</span><h3 className="text-[14px] font-semibold tracking-[-0.01em]">{p.title}</h3><Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge><span className="text-[12px] text-muted">{p.marks} marks</span></div>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`${ps.states.A} solved, ${ps.states.T} attempting, ${ps.states.W} unsuccessful, ${ps.states.N} not started`}>
                {CELL_ORDER.map((k) => <span key={k} className={cn('h-full transition-[width] duration-500', CELLS[k].dot)} style={{ width: `${(ps.states[k] / n) * 100}%` }} />)}
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-muted">{CELL_ORDER.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-[3px]', CELLS[k].dot)} />{CELLS[k].label}<span className="num text-ink2">{ps.states[k]}</span></li>)}</ul>
              <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-5">
                {[['Attempting', String(ps.attempting)], ['Solved', String(ps.solved)], ['Acceptance', subs ? `${acceptance}%` : '—'], ['Avg time', ps.avgMins ? `${ps.avgMins} min` : '—'], ['Avg attempts', ps.avgAttempts !== null ? String(ps.avgAttempts) : '—']].map(([l, v]) => (
                  <div key={l}><dt className="text-[11.5px] text-muted">{l}</dt><dd className="num mt-0.5 text-[17px] font-semibold tracking-[-0.01em]">{v}</dd></div>))}
              </dl>
              {all && <div className="mt-3 flex items-center gap-3"><div className="w-28"><Sparkline data={sim.hist.map((h) => h[pi])} color="var(--ok)" height={22} /></div><span className="text-[11.5px] text-faint">Solved over the last {sim.hist.length} updates</span></div>}
            </div>
            <div className="min-w-0">
              <div className="eyebrow mb-2">Most-failed tests</div>
              {top.length === 0 ? <p className="text-[12.5px] text-muted">No failing tests yet.</p> : (
                <ul className="space-y-2">{top.map(([t, c]) => (
                  <li key={t}><div className="flex items-baseline justify-between gap-3 text-[12px]"><span className="min-w-0 truncate text-ink2"><span className="font-mono text-[11px] text-faint">T{t + 1}</span> {testLabel(p.code, t)}</span><span className="num shrink-0 text-muted">{c} <span className="text-faint">· {Math.round((c / Math.max(1, failedSubs)) * 100)}%</span></span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-err/70 transition-[width] duration-500" style={{ width: `${(c / topMax) * 100}%` }} /></div></li>))}</ul>)}
              <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Failure types">{(Object.keys(KIND_LABEL) as FailKind[]).map((k) => <span key={k} className="inline-flex items-center gap-1.5 rounded-md bg-sunken px-2 py-0.5 text-[11.5px] text-muted">{KIND_LABEL[k]}<span className="num font-medium text-ink2">{ps.kinds[k]}</span></span>)}</div>
              <p className="mt-2.5 text-[11.5px] text-faint">Across {kindTotal === 1 && !Object.values(ps.kinds).some(Boolean) ? 'no' : 'all'} failed submissions{ps.ai > 0 ? ` · ${ps.ai} recorded AI request${ps.ai > 1 ? 's' : ''}` : ''}</p>
            </div>
          </li>)
      })}
    </ul>
  )
}

/* ───────── AI & review queue ───────── */
const STATUS_FILTERS = ['Needs action', 'Resolved', 'Dismissed', 'All'] as const
const KIND_FILTERS = opts([['all', 'All types'], ['ai', 'Recorded AI use'], ['pattern', 'Activity patterns']])
export function ReviewPanel({ sim, problems, students, notes, setNote, setStatus, open }: {
  sim: Sim; problems: SimProblem[]; students: Stu[]; notes: Record<string, string>; setNote: (id: string, v: string) => void; setStatus: (id: string, s: ReviewStatus) => void; open: Open
}) {
  const [sf, setSf] = useState<(typeof STATUS_FILTERS)[number]>('Needs action'), [kf, setKf] = useState('all')
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students])
  const mine = sim.reviews.filter((r) => byId.has(r.sid)).sort((a, b) => b.at - a.at)
  const list = mine.filter((r) => (sf === 'All' || (sf === 'Needs action' ? r.status === 'Open' || r.status === 'In review' : r.status === sf)) && (kf === 'all' || r.kind === kf))
  const aiReqs = students.reduce((a, s) => a + s.cells.reduce((x, c) => x + c.ai, 0), 0)
  const atLimit = students.reduce((a, s) => a + s.cells.filter((c) => c.ai >= AI_LIMIT).length, 0)
  const using = students.filter((s) => s.cells.some((c) => c.ai > 0)).length
  const count = (f: (typeof STATUS_FILTERS)[number]) => mine.filter((r) => (f === 'All' || (f === 'Needs action' ? r.status === 'Open' || r.status === 'In review' : r.status === f))).length
  return (
    <div>
      <div className="grid gap-px border-b border-line bg-line md:grid-cols-2">
        <div className="bg-surface p-4">
          <div className="flex items-center gap-2"><Badge tone="ai"><Sparkles size={11} />Recorded AI assistance</Badge><span className="text-[11.5px] text-faint">Facts from LabCode’s own assistant</span></div>
          <dl className="mt-3 grid grid-cols-3 gap-3">
            <div><dt className="text-[11.5px] text-muted">Requests</dt><dd className="num mt-0.5 text-[20px] font-semibold text-ai">{aiReqs}</dd></div>
            <div><dt className="text-[11.5px] text-muted">Students using it</dt><dd className="num mt-0.5 text-[20px] font-semibold">{using}<span className="text-[12px] font-normal text-muted"> / {students.length}</span></dd></div>
            <div><dt className="text-[11.5px] text-muted">At the limit</dt><dd className="num mt-0.5 text-[20px] font-semibold">{atLimit}<span className="text-[12px] font-normal text-muted"> problems</span></dd></div>
          </dl>
          <p className="mt-3 text-[12px] leading-relaxed text-muted">Each request is logged with its prompt, time and problem. Using the assistant within the session’s allowance is permitted. These entries are information, not accusations.</p>
        </div>
        <div className="bg-surface p-4">
          <div className="flex items-center gap-2"><Badge tone="warn"><Flag size={11} />Activity patterns</Badge><span className="text-[11.5px] text-faint">Heuristics, not findings</span></div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink2">Unusual timing or editor behaviour is surfaced so you can look at the work and talk to the student. A pattern can have many ordinary explanations.</p>
          <Popover className="w-[340px] p-4" trigger={({ toggle, open: o }) => <button onClick={toggle} aria-expanded={o} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brandink hover:underline"><Info size={13} />How flags are produced</button>}>
            {() => (
              <div className="space-y-3 text-[12.5px] leading-relaxed text-ink2">
                <div className="font-semibold text-ink">Method</div>
                <p><span className="font-medium">Recorded AI use.</span> Raised when a student uses all {AI_LIMIT} allowed assistant requests on one problem.</p>
                <p><span className="font-medium">Activity pattern.</span> Raised when a hard problem is accepted on the first attempt in well under the typical solve time, alongside large paste events in the editor.</p>
                <ul className="list-disc space-y-1 pl-4 text-muted"><li>Flags never change marks and nothing is penalised automatically.</li><li>LabCode only sees activity inside the platform. It cannot tell whether code came from an outside tool or who wrote it.</li><li>A teacher decides every outcome.</li></ul>
              </div>)}
          </Popover>
        </div>
      </div>
      <div className="flex items-start gap-2 border-b border-line bg-sunken/60 px-4 py-2.5 text-[12px] text-muted"><ShieldCheck size={14} className="mt-px shrink-0 text-faint" /><span>A flag is a prompt to review, not evidence of misconduct. Evidence below describes what was observed in the platform, and nothing is scored or penalised automatically.</span></div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <div role="tablist" aria-label="Queue status" className="inline-flex rounded-lg bg-sunken p-0.5">
          {STATUS_FILTERS.map((f) => <button key={f} role="tab" aria-selected={sf === f} onClick={() => setSf(f)} className={cn('flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition-all', sf === f ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--line)]' : 'text-muted hover:text-ink')}>{f}<span className="num text-faint">{count(f)}</span></button>)}
        </div>
        <Dropdown label="Type" value={kf} options={KIND_FILTERS} onChange={setKf} width={190} />
      </div>
      {list.length === 0 ? <EmptyState icon={<ShieldCheck size={18} />} title={sf === 'Needs action' ? 'Nothing needs your attention' : 'No items here'} text={sf === 'Needs action' ? 'New flags will appear here as the session goes on.' : 'Change the filters to see other items.'} /> : (
        <ul className="divide-y divide-line border-t border-line">
          {list.map((r) => <ReviewItem key={r.id} r={r} s={byId.get(r.sid)!} p={problems[r.pi]} t={sim.t} note={notes[rkey(r)] ?? ''} setNote={(v) => setNote(rkey(r), v)} setStatus={(st) => setStatus(r.id, st)} open={open} />)}
        </ul>)}
    </div>
  )
}

function ReviewItem({ r, s, p, t, note, setNote, setStatus, open }: { r: Review; s: Stu; p: SimProblem; t: number; note: string; setNote: (v: string) => void; setStatus: (s: ReviewStatus) => void; open: Open }) {
  const [showNote, setShowNote] = useState(!!note)
  const done = r.status === 'Resolved' || r.status === 'Dismissed'
  return (
    <li className={cn('px-5 py-4', done && 'bg-sunken/40')}>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => open(s.id, r.pi)} className="text-[13.5px] font-semibold hover:text-brandink hover:underline">{s.name}</button>
        <span className="font-mono text-[11px] text-faint">{s.roll}</span>
        <span className="text-[12px] text-muted">· {pLabel(r.pi)} {p.title}</span>
        <span className="ml-auto flex items-center gap-1.5"><Badge tone={r.kind === 'ai' ? 'ai' : 'warn'}>{r.kind === 'ai' ? <><Sparkles size={10} />Recorded AI use</> : <><Flag size={10} />Activity pattern</>}</Badge><Badge tone={statusTone(r.status)}>{r.status}</Badge></span>
      </div>
      <p className="mt-2 text-[13px] text-ink2">{r.reason}</p>
      <div className="mt-2 rounded-lg border border-line bg-surface px-3 py-2"><div className="eyebrow mb-1">Evidence</div><ul className="space-y-0.5 text-[12.5px] text-muted">{r.evidence.map((e, i) => <li key={i} className="flex gap-2"><span className="mt-[7px] size-1 shrink-0 rounded-full bg-line2" />{e}</li>)}</ul></div>
      {r.kind === 'pattern' && <p className="mt-2 text-[11.5px] text-faint">Estimated from timing and editor activity. This can’t show how the code was written.</p>}
      {showNote && <div className="mt-2.5"><label htmlFor={`rn-${r.id}`} className="sr-only">Review note</label><Textarea id={`rn-${r.id}`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a private note about what you found or decided" /></div>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-auto text-[11.5px] text-faint">Raised {ago(Math.max(0, t - r.at))}</span>
        <Button size="sm" v="ghost" onClick={() => setShowNote((v) => !v)}>{showNote ? 'Hide note' : note ? 'Show note' : 'Add note'}</Button>
        <Button size="sm" onClick={() => open(s.id, r.pi)}>View submission</Button>
        {done ? <Button size="sm" onClick={() => setStatus('Open')}>Reopen</Button> : <>
          {r.status === 'Open' && <Button size="sm" onClick={() => setStatus('In review')}>Start review</Button>}
          <Button size="sm" onClick={() => setStatus('Dismissed')}>Dismiss</Button>
          <Button size="sm" v="primary" onClick={() => setStatus('Resolved')}>Resolve</Button></>}
      </div>
    </li>
  )
}
