'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Download, FileText, Info, Search } from 'lucide-react'
import { RANK_WEIGHTS, agg, type Dataset } from '@/lib/analytics'
import { inputCls } from './forms'
import { Filter, downloadCsv, fmtDate, uniq } from './analytics-bits'
import { Move, Panel } from './charts'
import { Badge, Button, Card, EmptyState, Sparkline, cn } from './ui'

const PAGE = 25
const CRITERIA = [
  { k: 'score', label: 'Average score', w: RANK_WEIGHTS.score, color: 'var(--brand)', note: 'Mean score across labs the student attended' },
  { k: 'acc', label: 'Accuracy', w: RANK_WEIGHTS.accuracy, color: 'var(--c-teal)', note: 'Accepted share of all submissions' },
  { k: 'att', label: 'Attendance', w: RANK_WEIGHTS.attendance, color: 'var(--warn)', note: 'Labs attended out of labs held' },
  { k: 'q', label: 'Code quality', w: RANK_WEIGHTS.quality, color: 'var(--ok)', note: 'Mean quality score of accepted solutions' },
] as const

export function Rankings({ ds }: { ds: Dataset }) {
  const [poolKey, setPoolKey] = useState(ds.pools[0]?.key ?? '')
  const pool = ds.pools.find((p) => p.key === poolKey)
  const A = pool?.assessments.length ?? 0
  const [asOf, setAsOf] = useState<number | null>(null)
  const k = Math.min(asOf ?? A - 1, A - 1)
  const [group, setGroup] = useState('All'), [q, setQ] = useState(''), [all, setAll] = useState(false), [printing, setPrinting] = useState(false)
  const [open, setOpen] = useState(false)

  const rows = useMemo(() => {
    if (!pool) return []
    const keys = new Set(pool.assessments.slice(0, k + 1).map((a) => a.key))
    const out = []
    for (const [id, rk] of ds.ranks) {
      if (rk.pool !== pool.key) continue
      const s = ds.students.get(id)!, a = agg((ds.bySid.get(id) ?? []).filter((r) => keys.has(r.key)))
      out.push({ id, s, a, rank: rk.hist[k], prev: k > 0 ? rk.hist[k - 1] : null, comp: rk.compHist[k], hist: rk.hist.slice(0, k + 1), of: rk.of })
    }
    return out.sort((x, y) => x.rank - y.rank)
  }, [ds, pool, k])
  const groups = uniq(rows.map((r) => r.s.group))
  const view = useMemo(() => { const t = q.trim().toLowerCase(); return rows.filter((r) => (group === 'All' || r.s.group === group) && (!t || r.s.name.toLowerCase().includes(t) || r.s.rollNo.toLowerCase().includes(t))) }, [rows, group, q])
  const shown = all || printing ? view : view.slice(0, PAGE)
  const asOfLabel = pool?.assessments[k]

  const csv = () => downloadCsv(`labcode-rankings-${(pool?.label ?? 'pool').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${asOfLabel?.short.replace(/\s/g, '').toLowerCase()}.csv`,
    ['Rank', 'Previous rank', 'Movement', 'Name', 'Roll number', 'Group', 'Average score %', 'Problems solved', 'Problems assigned', 'Accuracy %', 'Attendance %', 'Average solve time (min)', 'Code quality', 'Ranking score'],
    view.map((r) => [r.rank, r.prev, r.prev === null ? '' : r.prev - r.rank, r.s.name, r.s.rollNo, r.s.group, r.a.score, r.a.solved, r.a.assigned, r.a.acceptance, r.a.attendance, r.a.solveMin, r.a.quality, r.comp]))
  const pdf = () => { setPrinting(true); setTimeout(() => { window.print(); setPrinting(false) }, 200) }

  if (!pool) return <Card><EmptyState icon={<Info size={18} />} title="No rankings yet" text="Rankings appear once a lab has been completed." /></Card>
  return (
    <div className="print-area space-y-5">
      <div className="hidden print:block"><h1 className="text-[18px] font-semibold">LabCode · Student rankings</h1><p className="mt-1 text-[12px]">{pool.label} · after {asOfLabel?.title} ({asOfLabel && fmtDate(asOfLabel.date, { month: 'short', day: 'numeric', year: 'numeric' })}) · {view.length} students</p></div>

      <div className="no-print flex flex-wrap items-center gap-2 print:hidden">
        <Filter label="Class" value={poolKey} onChange={(v) => { setPoolKey(v); setAsOf(null); setGroup('All') }} options={ds.pools.map((p) => ({ value: p.key, label: `${p.label} (${p.size})` }))} width={400} />
        <Filter label="After" value={String(k)} onChange={(v) => setAsOf(Number(v))} options={pool.assessments.map((a, i) => ({ value: String(i), label: a.title }))} width={300} />
        {groups.length > 1 && <Filter label="Group" value={group} onChange={setGroup} options={[{ value: 'All', label: 'All groups' }, ...groups.map((g) => ({ value: g, label: g }))]} width={160} />}
        <div className="ml-auto flex items-center gap-2"><Button icon={<Download size={14} />} onClick={csv}>Export CSV</Button><Button icon={<FileText size={14} />} onClick={pdf}>Export PDF</Button></div>
      </div>

      <Panel title="How ranking works" sub={`${pool.size} students ranked on ${A} equivalent assessment${A === 1 ? '' : 's'}`} className="print:break-inside-avoid"
        right={<button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="no-print text-[12.5px] font-medium text-brandink hover:underline print:hidden">{open ? 'Hide details' : 'Show details'}</button>}>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label={CRITERIA.map((c) => `${c.label} ${c.w * 100}%`).join(', ')}>{CRITERIA.map((c) => <span key={c.k} style={{ width: `${c.w * 100}%`, background: c.color }} />)}</div>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-4">{CRITERIA.map((c) => <li key={c.k} className="flex items-center gap-2 text-[12.5px]"><span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: c.color }} /><span className="font-medium text-ink2">{c.label}</span><span className="num ml-auto text-muted">{Math.round(c.w * 100)}%</span></li>)}</ul>
        {(open || printing) && (
          <div className="mt-4 grid gap-x-8 gap-y-3 border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted md:grid-cols-2">
            <div><div className="mb-1 font-medium text-ink2">Equivalent assessments only</div>Students are ranked against classmates in the same branch, semester and subject, on the same lab titles. Groups that sat the same labs on different days are compared directly. Assessments: {pool.assessments.map((a) => a.short).join(', ')}.</div>
            <div><div className="mb-1 font-medium text-ink2">What counts</div>{CRITERIA.map((c) => `${c.label}: ${c.note}.`).join(' ')} Ranking score = 50% score + 20% accuracy + 15% attendance + 15% quality.</div>
            <div><div className="mb-1 font-medium text-ink2">Ties and movement</div>Ties break on the faster average solve time, then roll number. Movement compares rank now with rank after the previous assessment, using only labs up to that point.</div>
            <div><div className="mb-1 font-medium text-ink2">What does not count</div>Recorded AI assistance is shown elsewhere but never affects rank. Solve time is displayed for context and used only as a tie-break. Rankings are a guide for teachers and are not shown to students.</div>
          </div>)}
      </Panel>

      <Card pad="p-0" className="overflow-hidden" aria-label="Rankings table">
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-line p-3 print:hidden">
          <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-[300px]"><Search size={14} className="absolute left-3 text-faint" /><span className="sr-only">Search rankings</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or roll number" className={cn(inputCls(), 'h-8 pl-8')} /></label>
          <span className="num ml-auto text-[12px] text-muted" aria-live="polite">After {asOfLabel?.short} · {view.length} student{view.length === 1 ? '' : 's'}</span>
        </div>
        {view.length === 0 ? <EmptyState icon={<Search size={18} />} title="No students match" text="Try a different name or group." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-[13px]">
              <thead><tr className="border-b border-line bg-sunken/60 text-left">{['Rank', 'Prev', 'Move', 'Student', 'Avg score', 'Solved', 'Accuracy', 'Attendance', 'Solve time', 'Quality', 'Rank history'].map((h, i) => <th key={h} scope="col" className={cn('eyebrow whitespace-nowrap px-3 py-2.5 font-medium', i === 0 && 'pl-4', i >= 4 && i <= 9 && 'text-right', i === 10 && 'pr-4')}>{h}</th>)}</tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-line transition-colors last:border-0 hover:bg-hover/60 print:break-inside-avoid">
                    <td className="py-2.5 pl-4 pr-3"><span className={cn('num inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[13px] font-semibold', r.rank <= 3 ? 'bg-brandsoft text-brandink' : 'text-ink2')}>{r.rank}</span></td>
                    <td className="num px-3 text-faint">{r.prev ?? '–'}</td>
                    <td className="px-3"><Move d={r.prev === null ? null : r.prev - r.rank} /></td>
                    <td className="px-3"><Link href={`/students/${r.s.rollNo}`} className="font-medium text-ink hover:text-brandink">{r.s.name}</Link><div className="flex items-center gap-1.5 text-[11.5px] text-faint"><span className="font-mono">{r.s.rollNo}</span><Badge mono>{r.s.group}</Badge></div></td>
                    <td className="px-3 text-right"><span className="num font-semibold">{Math.round(r.a.score)}%</span></td>
                    <td className="num px-3 text-right text-ink2">{r.a.solved}<span className="text-faint">/{r.a.assigned}</span></td>
                    <td className="num px-3 text-right text-ink2">{Math.round(r.a.acceptance)}%</td>
                    <td className={cn('num px-3 text-right', r.a.attendance < 75 ? 'font-medium text-warn' : 'text-ink2')}>{Math.round(r.a.attendance)}%</td>
                    <td className="num px-3 text-right text-ink2">{r.a.solveMin ? `${r.a.solveMin.toFixed(1)} min` : '–'}</td>
                    <td className="num px-3 text-right text-ink2">{r.a.quality ? Math.round(r.a.quality) : '–'}</td>
                    <td className="py-2 pl-3 pr-4"><div className="w-24">{r.hist.length > 1 ? <Sparkline data={r.hist.map((x) => -x)} height={26} color={r.prev !== null && r.prev - r.rank < 0 ? 'var(--err)' : 'var(--brand)'} /> : <span className="text-[11.5px] text-faint">first lab</span>}</div></td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
        {!all && !printing && view.length > PAGE && <div className="no-print flex items-center justify-between border-t border-line px-4 py-2.5 text-[12.5px] text-muted print:hidden"><span className="num">Showing top {PAGE} of {view.length}</span><Button size="sm" onClick={() => setAll(true)}>Show all {view.length}</Button></div>}
      </Card>
      <p className="text-[12px] leading-relaxed text-faint print:text-[10px]">Rank history shows each student’s place after every assessment (higher line means a better rank). Figures are prototype analytics derived from each lab’s recorded results, and the exported file contains exactly the rows shown after filters.</p>
    </div>
  )
}
