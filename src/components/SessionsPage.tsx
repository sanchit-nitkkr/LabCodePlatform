'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import type { CourseCatalog } from '@/services/courses/types'
import Link from 'next/link'
import { ArrowDown, ArrowUp, CalendarDays, ChevronLeft, ChevronRight, Copy, Eye, FlaskConical, ListFilter, Pencil, Play, Plus, Radio, Search, SearchX, Trash2, X, XCircle } from 'lucide-react'
import { useApp } from '@/lib/store'
import { fmtDay, todayStr } from '@/lib/session-types'
import { type Session, type SessionStatus } from '@/services/sessions/types'
import { cancelSession, deleteSession, duplicateSession, startSession } from '@/services/sessions/actions'
import { Badge, Button, Card, Dropdown, EmptyState, Page, ProgressBar, Segmented, Tip, cn } from './ui'
import { Modal, Textarea, Field } from './forms'
import { ActionMenu, type MenuItem } from './ActionMenu'
import { SessionStatusBadge, cohortOf, timeRange } from './session-bits'

const TABS = ['All Sessions', 'Live', 'Upcoming', 'Completed', 'Drafts', 'Cancelled'] as const
type Tab = (typeof TABS)[number]
const tabStatus: Record<Exclude<Tab, 'All Sessions'>, SessionStatus> = { Live: 'Live', Upcoming: 'Upcoming', Completed: 'Completed', Drafts: 'Draft', Cancelled: 'Cancelled' }
type SortKey = 'title' | 'date' | 'problems' | 'participants' | 'attendance' | 'score' | 'completion' | 'status'
const statusRank: Record<SessionStatus, number> = { Live: 0, Upcoming: 1, Draft: 2, Completed: 3, Cancelled: 4 }
const val = (s: Session, k: SortKey): number | string | null =>
  k === 'title' ? s.title : k === 'date' ? s.date + s.startTime : k === 'problems' ? s.problems.length : k === 'participants' ? s.participantIds.length : k === 'status' ? statusRank[s.status]
  : k === 'attendance' ? s.results?.attendance ?? null : k === 'score' ? s.results?.score ?? null : s.results?.completion ?? s.telemetry?.completion ?? null
const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null)

function Rail({ list }: { list: Session[] }) {
  const done = list.filter((s) => s.status === 'Completed' && s.results)
  const att = avg(done.map((s) => s.results!.attendance)), score = avg(done.map((s) => s.results!.score)), comp = avg(done.map((s) => s.results!.completion))
  const items = [
    { l: 'Total sessions', v: String(list.length), sub: `${list.filter((s) => s.status === 'Draft').length} drafts`, hint: 'All sessions including drafts and cancelled' },
    { l: 'Live now', v: String(list.filter((s) => s.status === 'Live').length), sub: 'in progress', live: true, hint: 'Sessions currently running' },
    { l: 'Upcoming', v: String(list.filter((s) => s.status === 'Upcoming').length), sub: 'scheduled', hint: 'Scheduled and not yet started' },
    { l: 'Avg attendance', v: att === null ? '–' : String(att), u: '%', sub: `${done.length} completed`, hint: 'Students who joined ÷ enrolled, across completed sessions' },
    { l: 'Avg performance', v: score === null ? '–' : String(score), u: '%', sub: 'mean score', hint: 'Marks obtained ÷ total marks, across completed sessions' },
    { l: 'Completion rate', v: comp === null ? '–' : String(comp), u: '%', sub: 'problems accepted', hint: 'Problems accepted ÷ problems assigned' },
  ]
  return (
    <section aria-label="Session summary" className="overflow-hidden rounded-card border border-line bg-line shadow-[0_1px_2px_rgb(16_24_40/.03)]">
      <div className="grid grid-cols-2 gap-px md:grid-cols-3 xl:grid-cols-6">
        {items.map((m) => (
          <div key={m.l} className="bg-surface px-4 py-4">
            <Tip text={m.hint}><span className="flex items-center gap-1.5 text-[12px] text-muted">{m.live && <span className="live-dot size-1.5 rounded-full bg-ok" />}{m.l}</span></Tip>
            <div className="num mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.03em]">{m.v}<span className="ml-px text-[15px] font-medium text-muted">{m.u}</span></div>
            <div className="mt-2 text-[12px] text-faint">{m.sub}</div>
          </div>))}
      </div>
    </section>
  )
}

/* ───────────── calendar ───────────── */
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const chip: Record<SessionStatus, string> = { Live: 'bg-oksoft text-ok', Upcoming: 'bg-brandsoft text-brandink', Completed: 'bg-sunken text-muted', Draft: 'bg-warnsoft text-warn', Cancelled: 'bg-errsoft text-err line-through' }
function CalendarView({ list }: { list: Session[] }) {
  const today = todayStr()
  const [cur, setCur] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [sel, setSel] = useState<string | null>(today)
  const first = new Date(cur.y, cur.m, 1)
  const lead = (first.getDay() + 6) % 7
  const days = Array.from({ length: Math.ceil((lead + new Date(cur.y, cur.m + 1, 0).getDate()) / 7) * 7 }, (_, i) => { const d = new Date(cur.y, cur.m, 1 - lead + i); return { s: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, d: d.getDate(), inMonth: d.getMonth() === cur.m } })
  const by = useMemo(() => { const m = new Map<string, Session[]>(); list.forEach((s) => s.date && m.set(s.date, [...(m.get(s.date) ?? []), s].sort((a, b) => a.startTime.localeCompare(b.startTime)))); return m }, [list])
  const step = (n: number) => setCur(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  const selList = sel ? by.get(sel) ?? [] : []
  const monthCount = days.filter((d) => d.inMonth).reduce((a, d) => a + (by.get(d.s)?.length ?? 0), 0)
  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-baseline gap-3"><h3 className="text-[15px] font-semibold tracking-[-0.01em]">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3><span className="text-[12px] text-muted">{monthCount} session{monthCount === 1 ? '' : 's'}</span></div>
        <div className="flex items-center gap-1"><Button size="sm" onClick={() => { const d = new Date(); setCur({ y: d.getFullYear(), m: d.getMonth() }); setSel(today) }}>Today</Button><Button size="sm" v="ghost" aria-label="Previous month" onClick={() => step(-1)}><ChevronLeft size={15} /></Button><Button size="sm" v="ghost" aria-label="Next month" onClick={() => step(1)}><ChevronRight size={15} /></Button></div>
      </div>
      <div role="grid" aria-label="Session calendar" className="grid grid-cols-7 overflow-hidden rounded-xl border border-line bg-line text-[12px]" style={{ gap: 1 }}>
        {DOW.map((d) => <div key={d} role="columnheader" className="eyebrow bg-sunken px-2.5 py-2">{d}</div>)}
        {days.map((c) => {
          const ev = by.get(c.s) ?? []
          return (
            <button key={c.s} role="gridcell" onClick={() => setSel(c.s)} aria-label={`${fmtDay(c.s, { weekday: 'long', month: 'long', day: 'numeric' })}, ${ev.length} sessions`} aria-selected={sel === c.s} className={cn('group min-h-[104px] bg-surface p-1.5 text-left align-top transition-colors hover:bg-hover/60', !c.inMonth && 'bg-sunken/50 opacity-60', sel === c.s && 'ring-2 ring-inset ring-brand')}>
              <span className={cn('num mb-1 inline-flex size-6 items-center justify-center rounded-full text-[12px]', c.s === today ? 'bg-brand font-semibold text-white' : 'text-muted')}>{c.d}</span>
              <span className="block space-y-0.5">
                {ev.slice(0, 2).map((s) => <span key={s.id} className={cn('block truncate rounded px-1.5 py-0.5 text-[10.5px] font-medium', chip[s.status])}><span className="num font-mono">{s.startTime}</span> {s.title.split(' · ')[0]} · {s.group}</span>)}
                {ev.length > 2 && <span className="block px-1 text-[10.5px] font-medium text-muted">+{ev.length - 2} more</span>}
              </span>
            </button>)
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">{(['Live', 'Upcoming', 'Completed', 'Draft', 'Cancelled'] as SessionStatus[]).map((s) => <span key={s} className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-[3px]', chip[s].split(' ')[0])} />{s}</span>)}</div>
      {sel && (
        <div className="mt-4 rounded-xl border border-line">
          <div className="flex items-center justify-between border-b border-line bg-sunken/60 px-4 py-2.5"><span className="text-[13px] font-semibold">{fmtDay(sel, { weekday: 'long', month: 'long', day: 'numeric' })}</span><span className="text-[12px] text-muted">{selList.length} session{selList.length === 1 ? '' : 's'}</span></div>
          {selList.length === 0 ? <p className="px-4 py-6 text-center text-[13px] text-muted">No sessions on this day.</p> : <ul className="divide-y divide-line">{selList.map((s) => (
            <li key={s.id}><Link href={`/sessions/${s.id}`} className="flex flex-wrap items-center gap-3 px-4 py-2.5 hover:bg-hover/60"><span className="num w-[92px] font-mono text-[12px] text-muted">{timeRange(s)}</span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{s.title}</span><span className="text-[12px] text-muted">{s.subject} · {cohortOf(s)}</span></span><SessionStatusBadge s={s.status} /></Link></li>))}</ul>}
        </div>)}
    </div>
  )
}

/* ───────────── page ───────────── */
export function SessionsPage({ sessions, catalog }: { sessions: Session[]; catalog: CourseCatalog }) {
  const { nav, toast, refresh } = useApp()
  const [pending, start] = useTransition()
  const [tab, setTab] = useState<Tab>('All Sessions')
  const [view, setView] = useState<'Table' | 'Calendar'>('Table')
  const [q, setQ] = useState(''); const [subj, setSubj] = useState('All subjects'); const [cohort, setCohort] = useState('All cohorts')
  const [sort, setSort] = useState<{ k: SortKey; d: 1 | -1 }>({ k: 'date', d: -1 })
  const [dlg, setDlg] = useState<{ kind: 'start' | 'cancel' | 'delete'; s: Session } | null>(null)
  const [reason, setReason] = useState(''); const [reasonErr, setReasonErr] = useState('')

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t, t === 'All Sessions' ? sessions.length : sessions.filter((s) => s.status === tabStatus[t]).length])) as Record<Tab, number>, [sessions])
  const cohorts = useMemo(() => [...new Set(sessions.map(cohortOf))].sort(), [sessions])
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const list = sessions.filter((s) => (tab === 'All Sessions' || s.status === tabStatus[tab]) && (!t || `${s.title} ${s.id} ${s.subject} ${s.teacher}`.toLowerCase().includes(t)) && (subj.startsWith('All') || s.subject === subj) && (cohort.startsWith('All') || cohortOf(s) === cohort))
    return list.sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); if (x === y) return 0; if (x === null) return 1; if (y === null) return -1; return (x > y ? 1 : -1) * sort.d })
  }, [sessions, tab, q, subj, cohort, sort])
  const filtering = !!q || !subj.startsWith('All') || !cohort.startsWith('All')
  const clear = () => { setQ(''); setSubj('All subjects'); setCohort('All cohorts') }
  useEffect(() => { setSort(tab === 'Upcoming' || tab === 'Drafts' ? { k: 'date', d: 1 } : { k: 'date', d: -1 }) }, [tab])

  const fail = (r: { errors?: Record<string, string>; message?: string }) => toast(r.errors?._form ?? r.message ?? 'Something went wrong', { kind: 'error' })
  const act = (s: Session, k: string) => {
    if (k === 'view') nav(`/sessions/${s.id}`)
    else if (k === 'edit') nav(`/sessions/${s.id}/edit`)
    else if (k === 'monitor') nav('/monitoring')
    else if (k === 'dup') start(async () => { const r = await duplicateSession(s.id); if (r.ok) { toast(r.message ?? 'Duplicated', { action: { label: 'Edit', to: `/sessions/${r.code}/edit` } }); refresh() } else fail(r) })
    else { setReason(''); setReasonErr(''); setDlg({ kind: k as 'start' | 'cancel' | 'delete', s }) }
  }
  const confirm = () => {
    if (!dlg) return
    const { kind, s } = dlg
    start(async () => {
      if (kind === 'cancel') { const r = await cancelSession(s.id, reason); if (!r.ok) { if (r.errors.reason) setReasonErr(r.errors.reason); else { setDlg(null); fail(r) } return }; setDlg(null); toast(`Cancelled “${s.title}”`); refresh(); return }
      const r = kind === 'start' ? await startSession(s.id) : await deleteSession(s.id)
      setDlg(null)
      if (r.ok) { toast(r.message ?? 'Done', kind === 'start' ? { action: { label: 'Monitor', to: '/monitoring' } } : undefined); refresh() } else fail(r)
    })
  }
  const menu = (s: Session): MenuItem[] => [
    { k: 'view', l: 'View details', icon: <Eye size={14} /> },
    s.status === 'Live' ? { k: 'monitor', l: 'Open monitoring', icon: <Radio size={14} /> } : { k: 'start', l: 'Start now', icon: <Play size={14} />, disabled: s.status !== 'Upcoming', hint: 'Only upcoming sessions can be started' },
    { k: 'edit', l: 'Edit', icon: <Pencil size={14} />, disabled: s.status !== 'Draft' && s.status !== 'Upcoming', hint: s.status === 'Live' ? 'Live sessions can’t be edited' : 'This session is read-only' },
    { k: 'dup', l: 'Duplicate', icon: <Copy size={14} /> },
    { k: 'cancel', l: 'Cancel session', icon: <XCircle size={14} />, disabled: s.status !== 'Upcoming', hint: 'Only upcoming sessions can be cancelled', divider: true },
    { k: 'delete', l: 'Delete', icon: <Trash2 size={14} />, danger: true, disabled: s.status !== 'Draft' && s.status !== 'Cancelled', hint: 'Only drafts and cancelled sessions can be deleted' },
  ]
  const Th = ({ k, children, right, className }: { k?: SortKey; children?: React.ReactNode; right?: boolean; className?: string }) => {
    const on = k && sort.k === k
    return <th scope="col" aria-sort={on ? (sort.d === 1 ? 'ascending' : 'descending') : undefined} className={cn('whitespace-nowrap border-b border-line bg-sunken/60 px-3 py-2.5 text-left font-medium first:pl-4 last:pr-4', right && 'text-right', className)}>
      {k ? <button onClick={() => setSort(on ? { k, d: (sort.d * -1) as 1 | -1 } : { k, d: k === 'title' ? 1 : -1 })} className={cn('eyebrow inline-flex items-center gap-1 hover:!text-ink', right && 'flex-row-reverse', on && '!text-ink')}>{children}{on ? (sort.d === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <span className="w-[11px]" />}</button> : <span className="eyebrow">{children}</span>}</th>
  }

  return (
    <Page className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="eyebrow">Teaching · Schedule</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Lab Sessions</h1><p className="mt-1.5 text-[13.5px] text-muted">Schedule, run and review practical sessions for every group.</p></div>
        <div className="flex items-center gap-2"><Segmented label="View" options={[{ value: 'Table', label: 'Table' }, { value: 'Calendar', label: 'Calendar' }]} value={view} onChange={setView} /><Button v="primary" icon={<Plus size={14} />} onClick={() => nav('/sessions/new')}>Create lab session</Button></div>
      </header>
      <Rail list={sessions} />
      <Card pad="p-0" className="overflow-hidden">
        <div role="tablist" aria-label="Session status" className="flex gap-1 overflow-x-auto border-b border-line px-3">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('relative -mb-px flex shrink-0 items-center gap-1.5 px-3 py-3 text-[13px] font-medium transition-colors', tab === t ? 'text-ink' : 'text-muted hover:text-ink')}>
              {t === 'Live' && counts.Live > 0 && <span className="live-dot size-1.5 rounded-full bg-ok" />}{t}<span className={cn('num rounded-md px-1.5 text-[11px]', tab === t ? 'bg-brandsoft text-brandink' : 'bg-sunken text-muted')}>{counts[t]}</span>
              {tab === t && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" />}</button>))}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-[300px]"><Search size={14} className="absolute left-3 text-faint" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, ID or teacher" aria-label="Search sessions" className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-8 text-[13px] placeholder:text-faint hover:border-line2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" />{q && <button aria-label="Clear search" onClick={() => setQ('')} className="absolute right-2 rounded p-0.5 text-faint hover:text-ink"><X size={13} /></button>}</label>
          <Dropdown label="Subject" value={subj} onChange={setSubj} options={['All subjects', ...catalog.subjects].map((v) => ({ value: v, label: v.replace('All subjects', 'All') }))} width={210} />
          <Dropdown label="Cohort" value={cohort} onChange={setCohort} options={['All cohorts', ...cohorts].map((v) => ({ value: v, label: v.replace('All cohorts', 'All') }))} width={250} icon={<ListFilter size={13} />} />
          {filtering && <Button v="ghost" size="sm" icon={<X size={12} />} onClick={clear}>Clear</Button>}
          <span className="num ml-auto text-[12px] text-muted" aria-live="polite">{rows.length} session{rows.length === 1 ? '' : 's'}</span>
        </div>

        {rows.length === 0 ? (
          sessions.length === 0 ? <EmptyState icon={<FlaskConical size={18} />} title="No lab sessions yet" text="Create your first session to schedule a practical for a group." action={<Button v="primary" icon={<Plus size={14} />} onClick={() => nav('/sessions/new')}>Create lab session</Button>} />
          : filtering ? <EmptyState icon={<SearchX size={18} />} title="No sessions match" text="Try a different search or clear a filter." action={<Button onClick={clear}>Clear filters</Button>} />
          : <EmptyState icon={<CalendarDays size={18} />} title={`No ${tab === 'All Sessions' ? '' : tab.toLowerCase() + ' '}sessions`} text={tab === 'Live' ? 'Nothing is running right now. Start an upcoming session to see it here.' : tab === 'Cancelled' ? 'Cancelled sessions will be listed here.' : 'Nothing in this view yet.'} action={<Button v="primary" icon={<Plus size={14} />} onClick={() => nav('/sessions/new')}>Create lab session</Button>} />
        ) : view === 'Calendar' ? <CalendarView list={rows} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1260px] text-[13px]">
              <thead><tr><Th k="title">Lab session</Th><Th>Subject</Th><Th>Branch · Sem</Th><Th>Group</Th><Th k="date">Date</Th><Th>Time</Th><Th k="problems" right>Problems</Th><Th k="participants" right>Students</Th><Th k="attendance" right>Attend.</Th><Th k="score" right>Avg score</Th><Th k="completion">Completion</Th><Th k="status">Status</Th><Th className="w-10"><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {rows.map((s) => {
                  const comp = s.results?.completion ?? s.telemetry?.completion ?? null
                  return (
                    <tr key={s.id} onClick={() => nav(`/sessions/${s.id}`)} className="group cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-hover/60">
                      <td className="px-3 py-2.5 pl-4"><Link href={`/sessions/${s.id}`} onClick={(e) => e.stopPropagation()} className="block max-w-[240px] truncate font-medium text-ink hover:text-brandink">{s.title}</Link><span className="font-mono text-[11px] text-faint">{s.id}</span></td>
                      <td className="px-3 py-2.5 text-ink2"><span className="block max-w-[150px] truncate">{s.subject.replace(' Lab', '')}</span></td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-muted">{s.branch} · {s.semester.replace('Semester ', 'Sem ')}</td>
                      <td className="px-3 py-2.5"><Badge mono>{s.group}</Badge></td>
                      <td className="whitespace-nowrap px-3 py-2.5">{s.date ? fmtDay(s.date, { month: 'short', day: 'numeric' }) : <span className="text-faint">Unscheduled</span>}<div className="text-[11px] text-faint">{s.date ? fmtDay(s.date, { weekday: 'short' }) : ''}</div></td>
                      <td className="num whitespace-nowrap px-3 py-2.5 font-mono text-[12px] text-muted">{timeRange(s)}</td>
                      <td className="num px-3 py-2.5 text-right">{s.problems.length}</td>
                      <td className="num px-3 py-2.5 text-right">{s.participantIds.length || <span className="text-faint">0</span>}</td>
                      <td className="num px-3 py-2.5 text-right">{s.results ? s.results.attendance + '%' : <span className="text-faint">–</span>}</td>
                      <td className="num px-3 py-2.5 text-right font-medium">{s.results ? s.results.score + '%' : <span className="text-faint">–</span>}</td>
                      <td className="px-3 py-2.5">{comp === null ? <span className="text-faint">–</span> : <div className="flex items-center gap-2"><span className="num w-8">{comp}%</span><ProgressBar className="w-12" value={comp} tone={comp >= 70 ? 'ok' : 'brand'} /></div>}</td>
                      <td className="px-3 py-2.5"><SessionStatusBadge s={s.status} /></td>
                      <td className="py-2 pl-1 pr-3"><ActionMenu label={`Actions for ${s.title}`} items={menu(s)} onSelect={(k) => act(s, k)} /></td>
                    </tr>)
                })}
              </tbody>
            </table>
          </div>)}
      </Card>

      <Modal open={dlg?.kind === 'start'} onClose={() => setDlg(null)} title="Start this session now?" description="Students in the group can join immediately."
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Not yet</Button><Button v="primary" icon={<Play size={14} />} disabled={pending} onClick={confirm}>Start session</Button></>}>
        {dlg && <p>“{dlg.s.title}” for {cohortOf(dlg.s)} will go live with today’s date and the current time as its start. The scheduled duration of the session is kept.</p>}
      </Modal>
      <Modal open={dlg?.kind === 'cancel'} onClose={() => setDlg(null)} title="Cancel this session?" description="Participants will see the session as cancelled. This can’t be undone."
        footer={<><Button onClick={() => setDlg(null)}>Keep session</Button><Button v="primary" className="!bg-err" disabled={pending} onClick={confirm}>Cancel session</Button></>}>
        <Field label="Reason" htmlFor="cancel-reason" error={reasonErr} required><Textarea id="cancel-reason" data-autofocus rows={3} value={reason} error={!!reasonErr} onChange={(e) => { setReason(e.target.value); setReasonErr('') }} placeholder="e.g. Lab room unavailable" /></Field>
      </Modal>
      <Modal open={dlg?.kind === 'delete'} onClose={() => setDlg(null)} title="Delete this session?" description={dlg ? `“${dlg.s.title}” will be permanently removed.` : ''}
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Cancel</Button><Button v="primary" className="!bg-err" disabled={pending} onClick={confirm}>Delete</Button></>}>
        <p>Only drafts and cancelled sessions can be deleted. Completed sessions are kept for reporting.</p>
      </Modal>
    </Page>
  )
}
void Badge
