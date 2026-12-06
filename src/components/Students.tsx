'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search, SearchX, Sparkles, Users } from 'lucide-react'
import { agg, filterRecs, series, type Agg } from '@/lib/analytics'
import { useApp } from '@/lib/store'
import { inputCls } from './forms'
import { Filter, opts, pct, uniq, useDataset } from './analytics-bits'
import { type AnalyticsData } from '@/services/students/types'
import { Move, StatCard } from './charts'
import { Badge, Button, Card, EmptyState, Page, Sparkline, cn } from './ui'

type Row = { id: string; name: string; roll: string; group: string; branch: string; sem: string; a: Agg; labsTotal: number; rank: number | null; of: number; move: number | null; pool: string }
type SortKey = 'name' | 'attendance' | 'labs' | 'solved' | 'score' | 'acc' | 'attempts' | 'time' | 'quality' | 'ai' | 'rank' | 'move'
const SHOW = [{ value: 'All', label: 'Everyone' }, { value: 'top', label: 'Top 10 in class' }, { value: 'attn', label: 'Needs attention' }, { value: 'rising', label: 'Moving up' }, { value: 'falling', label: 'Moving down' }]
const PAGE = 20

export function Students({ data }: { data: AnalyticsData }) {
  const { nav } = useApp()
  const ds = useDataset(data)
  const [year, setYear] = useState('All'), [branch, setBranch] = useState('All'), [sem, setSem] = useState('All'), [group, setGroup] = useState('All'), [subject, setSubject] = useState('All')
  const [q, setQ] = useState(''), [show, setShow] = useState('All'), [page, setPage] = useState(0)
  const [sort, setSort] = useState<{ k: SortKey; d: 1 | -1 }>({ k: 'name', d: 1 })

  const labsBySubject = useMemo(() => (subject === 'All' ? ds.recs : ds.recs.filter((r) => r.subject === subject)), [ds, subject])
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = []
    for (const s of data.students) {
      if ((year !== 'All' && s.academicYear !== year) || (branch !== 'All' && s.branch !== branch) || (sem !== 'All' && s.semester !== sem) || (group !== 'All' && s.group !== group)) continue
      const recs = (ds.bySid.get(s.id) ?? []).filter((r) => subject === 'All' || r.subject === subject)
      if (subject !== 'All' && !recs.length) continue
      const rk = ds.ranks.get(s.id)
      out.push({ id: s.id, name: s.name, roll: s.rollNo, group: s.group, branch: s.branch, sem: s.semester, a: agg(recs), labsTotal: recs.length, rank: rk?.rank ?? null, of: rk?.of ?? 0, move: rk && rk.prev !== null ? rk.prev - rk.rank : null, pool: rk?.pool ?? '' })
    }
    return out
  }, [data.students, ds, year, branch, sem, group, subject])

  // Class-level numbers are computed over every lab participation of the students in view.
  const ids = useMemo(() => new Set(rows.map((r) => r.id)), [rows])
  const recs = useMemo(() => labsBySubject.filter((r) => ids.has(r.sid)), [labsBySubject, ids])
  const cls = useMemo(() => agg(recs), [recs])
  const trend = useMemo(() => series(recs, ds.assess), [recs, ds.assess])
  const spark = (f: (g: Agg) => number) => (trend.length > 1 ? trend.map((t) => f(t.g)) : null)

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    const v = (r: Row) => ({ name: 0, attendance: r.a.attendance, labs: r.a.labsDone, solved: r.a.solved, score: r.a.score, acc: r.a.acceptance, attempts: r.a.attempts, time: r.a.solveMin || 999, quality: r.a.quality, ai: r.a.aiRate, rank: r.rank !== null && r.of ? r.rank / r.of : 9999, move: r.move ?? -999 }[sort.k])
    return rows
      .filter((r) => (!t || r.name.toLowerCase().includes(t) || r.roll.toLowerCase().includes(t)) && (show === 'All' || (show === 'top' ? r.rank !== null && r.rank <= 10 : show === 'attn' ? r.a.n > 0 && (r.a.attendance < 75 || r.a.score < 45) : show === 'rising' ? (r.move ?? 0) > 0 : (r.move ?? 0) < 0)))
      .sort((x, y) => (sort.k === 'name' ? x.name.localeCompare(y.name) * sort.d : (v(x) - v(y)) * sort.d || x.roll.localeCompare(y.roll)))
  }, [rows, q, show, sort])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE)), cur = Math.min(page, pages - 1)
  const view = filtered.slice(cur * PAGE, cur * PAGE + PAGE)
  const filtering = year !== 'All' || branch !== 'All' || sem !== 'All' || group !== 'All' || subject !== 'All' || !!q || show !== 'All'
  const clear = () => { setYear('All'); setBranch('All'); setSem('All'); setGroup('All'); setSubject('All'); setQ(''); setShow('All'); setPage(0) }
  const resetPage = <T,>(f: (v: T) => void) => (v: T) => { f(v); setPage(0) }

  const Th = ({ k, children, right, className }: { k: SortKey; children: React.ReactNode; right?: boolean; className?: string }) => {
    const on = sort.k === k
    return (
      <th scope="col" aria-sort={on ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'} className={cn('sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface px-3 py-2.5 text-left', right && 'text-right', className)}>
        <button onClick={() => setSort(on ? { k, d: (-sort.d) as 1 | -1 } : { k, d: k === 'name' || k === 'rank' || k === 'time' || k === 'attempts' ? 1 : -1 })} className={cn('eyebrow inline-flex items-center gap-1 hover:!text-ink', right && 'flex-row-reverse', on && '!text-ink')}>
          {children}{on ? (sort.d === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ChevronsUpDown size={11} className="text-faint" />}
        </button>
      </th>)
  }
  const dash = <span className="text-faint">–</span>
  const none = (r: Row) => r.a.n === 0

  return (
    <Page className="max-w-[1320px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="eyebrow">Teaching · Roster</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Students</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">How each student and class is doing across completed labs. Click a student for their full profile.</p></div>
        <Button onClick={() => nav('/reports')}>Open Reports &amp; Analytics</Button>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-y border-line py-3" role="group" aria-label="Class filters">
        <Filter label="Year" value={year} onChange={resetPage(setYear)} options={opts('All', uniq(data.students.map((s) => s.academicYear)))} width={150} />
        <Filter label="Branch" value={branch} onChange={resetPage(setBranch)} options={opts('All', uniq(data.students.map((s) => s.branch)))} width={170} />
        <Filter label="Semester" value={sem} onChange={resetPage(setSem)} options={opts('All', uniq(data.students.map((s) => s.semester)))} width={170} />
        <Filter label="Group" value={group} onChange={resetPage(setGroup)} options={opts('All', uniq(data.students.map((s) => s.group)))} width={140} />
        <Filter label="Subject" value={subject} onChange={resetPage(setSubject)} options={opts('All', uniq(data.labs.map((l) => l.subject)))} width={230} />
        {filtering && <Button v="ghost" size="sm" onClick={clear}>Clear all</Button>}
        <span className="num ml-auto text-[12px] text-muted">{data.labs.length} completed labs in range</span>
      </div>

      <section aria-label="Class overview" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <StatCard label="Total students" value={rows.length} sub={rows.length ? `${new Set(rows.map((r) => r.group)).size} group${new Set(rows.map((r) => r.group)).size > 1 ? 's' : ''}` : 'None match'} />
        {([
          ['Avg attendance', cls.attendance, '%', (g: Agg) => g.attendance, undefined],
          ['Avg performance', cls.score, '%', (g: Agg) => g.score, undefined],
          ['Avg accuracy', cls.acceptance, '%', (g: Agg) => g.acceptance, undefined],
          ['Avg completion', cls.completion, '%', (g: Agg) => g.completion, undefined],
          ['Avg code quality', cls.quality, '', (g: Agg) => g.quality, undefined],
          ['AI assistance rate', cls.aiRate, '%', (g: Agg) => g.aiRate, 'ai' as const],
        ] as const).map(([l, v, u, f, tone]) => (
          <StatCard key={l} label={l} value={recs.length ? Math.round(v) : '–'} unit={recs.length ? u : undefined} tone={tone}
            sub={spark(f) ? <div className="w-full"><Sparkline data={spark(f)!} color={tone ? 'var(--ai)' : 'var(--brand)'} height={22} dot={false} /></div> : <span className="text-faint">No trend yet</span>} />))}
      </section>
      <p className="-mt-3 text-[12px] text-faint">Accuracy is the share of submissions that were accepted. AI assistance rate is the share of attempted problems with at least one request recorded by LabCode’s assistant. It says nothing about outside tools.</p>

      <Card pad="p-0" className="overflow-hidden" aria-labelledby="stu-table">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <h2 id="stu-table" className="sr-only">Student table</h2>
          <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-[300px]"><Search size={14} className="absolute left-3 text-faint" /><span className="sr-only">Search students</span><input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search name or roll number" className={cn(inputCls(), 'h-8 pl-8')} /></label>
          <Filter label="Show" value={show} onChange={resetPage(setShow)} options={SHOW} width={190} />
          <span className="num ml-auto text-[12px] text-muted" aria-live="polite">{filtered.length} student{filtered.length === 1 ? '' : 's'}</span>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={rows.length ? <SearchX size={18} /> : <Users size={18} />} title={rows.length ? 'No students match' : 'No students in this view'} text={rows.length ? 'Try a different search or quick filter.' : 'No students match these class filters. Change or clear a filter to continue.'} action={filtering ? <Button onClick={clear}>Clear filters</Button> : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1280px] border-separate border-spacing-0 text-[13px]">
              <thead><tr>
                <Th k="name" className="sticky left-0 z-20 min-w-[210px] pl-4">Student</Th><th scope="col" className="sticky top-0 border-b border-line bg-surface px-3"><span className="eyebrow">Group</span></th>
                <Th k="attendance" right>Attend.</Th><Th k="labs" right>Labs</Th><Th k="solved" right>Solved</Th><Th k="score" right>Avg score</Th><Th k="acc" right>Accuracy</Th><Th k="attempts" right>Attempts</Th><Th k="time" right>Solve time</Th><Th k="quality" right>Quality</Th><Th k="ai" right>AI assist</Th><Th k="rank" right>Rank</Th><Th k="move" className="pr-4">Move</Th>
              </tr></thead>
              <tbody className="[&_td]:whitespace-nowrap">
                {view.map((r) => (
                  <tr key={r.id} onClick={() => nav(`/students/${r.roll}`)} className="group cursor-pointer">
                    <td className="sticky left-0 z-[5] border-b border-line bg-surface py-2.5 pl-4 pr-3 group-hover:bg-hover"><Link href={`/students/${r.roll}`} onClick={(e) => e.stopPropagation()} className="block max-w-[190px] truncate font-medium text-ink hover:text-brandink">{r.name}</Link><span className="font-mono text-[11px] text-faint">{r.roll}</span></td>
                    <td className="border-b border-line px-3 group-hover:bg-hover"><Badge mono>{r.group}</Badge></td>
                    <td className={cn('num border-b border-line px-3 text-right group-hover:bg-hover', !none(r) && r.a.attendance < 75 && 'font-medium text-warn')}>{none(r) ? dash : pct(r.a.attendance)}</td>
                    <td className="num border-b border-line px-3 text-right text-ink2 group-hover:bg-hover">{none(r) ? dash : <>{r.a.labsDone}<span className="text-faint">/{r.labsTotal}</span></>}</td>
                    <td className="num border-b border-line px-3 text-right text-ink2 group-hover:bg-hover">{none(r) ? dash : <>{r.a.solved}<span className="text-faint">/{r.a.assigned}</span></>}</td>
                    <td className="border-b border-line px-3 text-right group-hover:bg-hover">{none(r) ? dash : <span className="inline-flex items-center justify-end gap-2"><span className="hidden h-1.5 w-10 overflow-hidden rounded-full bg-sunken lg:block"><span className="block h-full rounded-full bg-brand" style={{ width: `${r.a.score}%` }} /></span><span className="num font-medium">{Math.round(r.a.score)}%</span></span>}</td>
                    <td className="num border-b border-line px-3 text-right text-ink2 group-hover:bg-hover">{none(r) ? dash : pct(r.a.acceptance)}</td>
                    <td className="num border-b border-line px-3 text-right text-ink2 group-hover:bg-hover">{none(r) ? dash : r.a.attempts.toFixed(1)}</td>
                    <td className="num border-b border-line px-3 text-right text-ink2 group-hover:bg-hover">{none(r) || !r.a.solveMin ? dash : `${r.a.solveMin.toFixed(1)} min`}</td>
                    <td className="num border-b border-line px-3 text-right text-ink2 group-hover:bg-hover">{none(r) || !r.a.quality ? dash : Math.round(r.a.quality)}</td>
                    <td className="border-b border-line px-3 text-right group-hover:bg-hover">{none(r) ? dash : r.a.aiRate > 0 ? <span className="num inline-flex items-center justify-end gap-1 text-ai"><Sparkles size={11} />{Math.round(r.a.aiRate)}%</span> : <span className="num text-faint">0%</span>}</td>
                    <td className="num border-b border-line px-3 text-right group-hover:bg-hover">{r.rank ? <><span className="font-semibold">#{r.rank}</span><span className="text-faint"> / {r.of}</span></> : dash}</td>
                    <td className="border-b border-line py-2.5 pl-3 pr-4 group-hover:bg-hover"><Move d={r.move} /></td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
        {filtered.length > PAGE && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[12.5px] text-muted">
            <span className="num">{cur * PAGE + 1}–{Math.min(filtered.length, cur * PAGE + PAGE)} of {filtered.length}</span>
            <div className="flex items-center gap-1"><Button size="sm" v="ghost" icon={<ChevronLeft size={14} />} disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label="Previous page" /><span className="num px-1">Page {cur + 1} of {pages}</span><Button size="sm" v="ghost" icon={<ChevronRight size={14} />} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label="Next page" /></div>
          </div>)}
      </Card>
      <p className="text-[12px] leading-relaxed text-faint">Rank is computed within students who took equivalent assessments (same branch, semester and subject), not within the filtered view. Sorting by rank orders by relative position so different classes compare fairly, and movement compares the latest lab with the one before it. Figures are prototype analytics derived from each lab’s recorded results.</p>
    </Page>
  )
}
