'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, CalendarX2, Check, ChevronRight, Clock, FlaskConical, Radio, Sparkles, X } from 'lucide-react'
import { agg } from '@/lib/analytics'
import { stuStats } from '@/services/sessions/mock/live-sim'
import { labMarks } from '@/lib/student-analytics'
import { fmtIn } from '@/lib/store'
import { fmtDate } from '../analytics-bits'
import { EmptyState, LiveDot, Page, ProgressBar, cn } from '../ui'
import { useStudent } from './StudentProvider'
import type { StudentSession } from '@/services/students/types'

const TABS = ['Active', 'Upcoming', 'Completed', 'Missed'] as const
type Tab = (typeof TABS)[number]
const M = ({ k, children, tone }: { k: string; children: React.ReactNode; tone?: 'ai' }) => <div className="min-w-[64px]"><div className="text-[11.5px] text-muted">{k}</div><div className={cn('num mt-0.5 text-[14px] font-semibold tracking-[-0.01em]', tone === 'ai' && 'text-ai')}>{children}</div></div>
const dash = <span className="font-normal text-faint">–</span>

function Row({ s }: { s: StudentSession }) {
  const { live, mine } = useStudent()
  const rec = mine.find((r) => r.lab === s.id)
  const g = rec && rec.attended ? agg([rec]) : null
  const isLive = s.status === 'Live' && live
  const P = s.problems.length
  const solved = isLive ? live.stats.solved : g ? g.solved : 0
  const marks = isLive ? live.earned : rec ? labMarks(rec).earned : 0
  const when = `${fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric' })} · ${s.startTime}–${s.endTime}`
  const missed = rec && !rec.attended
  const liveAi = isLive ? live.stu.cells.reduce((t, c) => t + c.ai, 0) : 0
  return (
    <li>
      <Link href={`/student/sessions/${s.id}`} className="group grid items-center gap-x-6 gap-y-4 rounded-card border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(16_24_40/.03)] transition-colors hover:border-line2 hover:bg-hover/40 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto_20px] lg:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isLive ? <span className="inline-flex items-center gap-1.5 rounded-md bg-oksoft px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-ok"><LiveDot />Live</span> : s.status === 'Upcoming' ? <span className="rounded-md bg-brandsoft px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-brandink">Upcoming</span> : missed ? <span className="rounded-md bg-errsoft px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-err">Missed</span> : <span className="rounded-md bg-sunken px-1.5 py-[1px] text-[11px] font-semibold uppercase tracking-wide text-muted">Completed</span>}
            <span className="font-mono text-[11px] text-faint">{s.id}</span>
          </div>
          <div className="mt-1.5 truncate text-[15px] font-semibold tracking-[-0.01em] group-hover:text-brandink">{s.title}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-muted"><span className="inline-flex items-center gap-1"><FlaskConical size={12} className="text-faint" />{s.subject}</span><span className="inline-flex items-center gap-1"><CalendarDays size={12} className="text-faint" />{when}</span></div>
        </div>
        <div className="min-w-0">
          <div className="mb-1.5 flex items-baseline justify-between text-[12.5px]"><span className="text-muted">{P} problem{P === 1 ? '' : 's'} · {s.totalMarks} marks</span>{(isLive || g) && <span className="num font-medium text-ink2">{solved}/{P} solved</span>}</div>
          {isLive || g ? <ProgressBar value={P ? (solved / P) * 100 : 0} tone={solved === P ? 'ok' : 'brand'} h={6} /> : <div className="flex flex-wrap gap-1.5">{s.problems.slice(0, 3).map((p) => <span key={p.id} className="max-w-[150px] truncate rounded-md bg-sunken px-1.5 py-0.5 text-[11.5px] text-muted">{p.title}</span>)}{P > 3 && <span className="rounded-md bg-sunken px-1.5 py-0.5 text-[11.5px] text-muted">+{P - 3}</span>}</div>}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {s.status === 'Upcoming' ? <M k="Starts in">{fmtIn(s.inSec)}</M> : <>
            <M k="Score">{isLive ? <>{marks}<span className="font-normal text-faint">/{live.total}</span></> : g ? `${rec!.score}%` : dash}</M>
            <M k="Attendance">{isLive || g ? <span className="inline-flex items-center gap-1 text-ok"><Check size={13} strokeWidth={3} />Present</span> : missed ? <span className="inline-flex items-center gap-1 text-err"><X size={13} strokeWidth={3} />Absent</span> : dash}</M>
            <M k="Accuracy">{isLive ? `${live.stats.accuracy}%` : g ? `${Math.round(g.acceptance)}%` : dash}</M>
            <M k="Solve time">{g && g.solveMin ? `${g.solveMin} min` : isLive ? `${live.stats.mins} min` : dash}</M>
            <M k="AI assistance" tone="ai">{isLive ? (liveAi ? <span className="inline-flex items-center gap-1"><Sparkles size={11} />{liveAi}</span> : 'None') : g ? (g.ai ? <span className="inline-flex items-center gap-1"><Sparkles size={11} />{g.ai}</span> : 'None') : dash}</M>
          </>}
        </div>
        <ChevronRight size={16} className="hidden text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink lg:block" />
      </Link>
    </li>
  )
}

export function Sessions() {
  const { live, upcoming, completed, missed } = useStudent()
  const lists = useMemo(() => ({ Active: live ? [live.s] : [], Upcoming: upcoming, Completed: completed.map((x) => x.s), Missed: missed.map((x) => x.s) }), [live, upcoming, completed, missed])
  const [tab, setTab] = useState<Tab>(live ? 'Active' : 'Upcoming')
  const list = lists[tab]
  const empty = { Active: ['No lab is running right now', 'When your teacher starts a lab for your group, it shows up here and you can jump straight in.'], Upcoming: ['Nothing scheduled yet', 'New labs for your group appear here as soon as they are scheduled.'], Completed: ['No completed labs yet', 'Your results and teacher feedback will collect here after each lab.'], Missed: ['No missed labs', 'You’ve attended every lab so far. Keep it up.'] }[tab]
  const icon = { Active: <Radio size={18} />, Upcoming: <CalendarDays size={18} />, Completed: <Clock size={18} />, Missed: <CalendarX2 size={18} /> }[tab]
  return (
    <Page className="max-w-[1100px] space-y-6">
      <header><div className="eyebrow">My workspace</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">My Lab Sessions</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">Every lab for your group, from what’s live now to the ones you’ve finished. Open a completed lab for your full report.</p></header>
      <div role="tablist" aria-label="Session views" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('relative -mb-px flex shrink-0 items-center gap-1.5 px-3 py-3 text-[13px] font-medium transition-colors', tab === t ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand' : 'text-muted hover:text-ink')}>
          {t === 'Active' && lists.Active.length > 0 && <span className="live-dot size-1.5 rounded-full bg-ok" />}{t}<span className={cn('num rounded-md px-1.5 text-[11px]', tab === t ? 'bg-brandsoft text-brandink' : 'bg-sunken text-muted', t === 'Missed' && lists.Missed.length > 0 && tab !== t && 'bg-errsoft text-err')}>{lists[t].length}</span></button>)}
      </div>
      {list.length === 0 ? <div className="rounded-card border border-line bg-surface"><EmptyState icon={icon} title={empty[0]} text={empty[1]} /></div> : <ul className="space-y-3">{list.map((s) => <Row key={s.id} s={s} />)}</ul>}
    </Page>
  )
}
