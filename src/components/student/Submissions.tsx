'use client'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Info, Search } from 'lucide-react'
import { agg } from '@/lib/analytics'
import type { Submission } from '@/services/submissions/types'
import { CodeBlock } from '../Code'
import { Drawer, inputCls } from '../forms'
import { Filter, fmtDate, opts } from '../analytics-bits'
import { Bars, ChartCard, StatCard } from '../charts'
import { Badge, Button, Card, EmptyState, Page, cn, diffTone } from '../ui'
import { useStudent } from './StudentProvider'
import { Check, X } from 'lucide-react'

const STATUS_TONE = { Accepted: 'ok', 'Wrong answer': 'err', 'Compile error': 'warn', 'Runtime error': 'err', 'Time limit': 'warn' } as const
const RESULTS = ['Accepted', 'Wrong answer', 'Compile error', 'Runtime error', 'Time limit']
const PAGE = 12

function Detail({ row, onClose }: { row: Submission; onClose: () => void }) {
  const ce = row.status === 'Compile error'
  const src = row.source, tests = row.testResults
  return (
    <Drawer open onClose={onClose} width={600} title={row.problem} subtitle={<span className="flex flex-wrap items-center gap-2"><Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge><span>{row.lab} · attempt #{row.n}</span><span className="num">{fmtDate(row.at.slice(0, 10))} {row.at.slice(11)}</span></span>}>
      <div className="space-y-5 p-5">
        <div className="grid grid-cols-3 gap-3">{[['Tests passed', ce ? 'Did not run' : `${row.passed} of ${row.tests}`], ['Runtime', row.runtime ? `${row.runtime} ms` : '–'], ['Difficulty', row.diff]].map(([k, v]) => <div key={k} className="rounded-lg border border-line bg-surface px-3 py-2"><div className="text-[11.5px] text-muted">{k}</div><div className="num mt-0.5 text-[14px] font-semibold">{v}</div></div>)}</div>
        <div><div className="eyebrow mb-2">Source code</div><CodeBlock code={src.text} flag={src.bugLine} className="max-h-[300px]" />
          {ce && <pre className="mt-2 overflow-auto rounded-lg border border-err/25 bg-errsoft px-3 py-2 font-mono text-[11.5px] leading-relaxed text-err">{row.compileError}</pre>}
          {src.bugLine >= 0 && !ce && <p className="mt-2 flex items-start gap-1.5 text-[12px] text-muted"><Info size={13} className="mt-0.5 shrink-0 text-faint" /><span><span className="font-medium text-ink2">Estimated.</span> {src.note} A heuristic comparison with the reference solution, not a verdict.</span></p>}</div>
        {!ce && <div><div className="eyebrow mb-2">Test cases</div><ul className="grid gap-1.5 sm:grid-cols-2">{tests.map((t) => <li key={t.i} className={cn('flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px]', t.pass ? 'border-ok/20 bg-oksoft/60' : 'border-err/25 bg-errsoft/70')}>{t.pass ? <Check size={13} strokeWidth={3} className="shrink-0 text-ok" /> : <X size={13} strokeWidth={3} className="shrink-0 text-err" />}<span className="min-w-0 flex-1 truncate text-ink2">{t.label}</span>{t.hidden && <span className="text-[10.5px] uppercase tracking-wide text-faint">hidden</span>}</li>)}</ul></div>}
      </div>
    </Drawer>
  )
}

export function Submissions({ rows }: { rows: Submission[] }) {
  const { mine } = useStudent()
  const [lab, setLab] = useState('All'), [status, setStatus] = useState('All'), [q, setQ] = useState(''), [page, setPage] = useState(0)
  const [open, setOpen] = useState<Submission | null>(null)
  const labs = [...new Set(rows.map((r) => r.lab))]
  const f = rows.filter((r) => (lab === 'All' || r.lab === lab) && (status === 'All' || r.status === status) && (!q.trim() || r.problem.toLowerCase().includes(q.trim().toLowerCase())))
  const pages = Math.max(1, Math.ceil(f.length / PAGE)), cur = Math.min(page, pages - 1)
  const a = agg(mine), acc = rows.filter((r) => r.status === 'Accepted').length
  const byLab = labs.slice().reverse().map((l) => ({ x: l, ...Object.fromEntries(RESULTS.map((s) => [s, rows.filter((r) => r.lab === l && r.status === s).length])) }))
  return (
    <Page className="max-w-[1100px] space-y-6">
      <header><div className="eyebrow">My workspace</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Submissions</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">Everything you’ve submitted in labs. Open any submission to see the code, test results and what to look at next.</p></header>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4"><StatCard label="Submissions" value={rows.length} /><StatCard label="Accepted" value={acc} tone="ok" sub={`${rows.length ? Math.round((acc / rows.length) * 100) : 0}% of submissions`} /><StatCard label="First-attempt accuracy" value={Math.round(a.firstAttempt)} unit="%" sub="problems accepted on try one" /><StatCard label="Avg attempts" value={a.attempts.toFixed(1)} sub="per attempted problem" /></section>
      <ChartCard title="Outcomes by lab" sub="How your submissions turned out" height={220} legend={[{ label: 'Accepted', color: 'var(--ok)' }, { label: 'Wrong answer', color: 'var(--err)' }, { label: 'Compile error', color: 'var(--warn)' }, { label: 'Runtime error', color: 'var(--ai)' }, { label: 'Time limit', color: 'var(--c-slate)' }]}>
        <Bars data={byLab} stacked bars={[{ key: 'Accepted', label: 'Accepted', color: 'var(--ok)' }, { key: 'Wrong answer', label: 'Wrong answer', color: 'var(--err)' }, { key: 'Compile error', label: 'Compile error', color: 'var(--warn)' }, { key: 'Runtime error', label: 'Runtime error', color: 'var(--ai)' }, { key: 'Time limit', label: 'Time limit', color: 'var(--c-slate)' }]} />
      </ChartCard>
      <Card pad="p-0" className="overflow-hidden" aria-label="Submission history">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <label className="relative flex min-w-[200px] flex-1 items-center sm:max-w-[260px]"><Search size={14} className="absolute left-3 text-faint" /><span className="sr-only">Search problems</span><input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search problems" className={cn(inputCls(), 'h-8 pl-8')} /></label>
          <Filter label="Lab" value={lab} onChange={(v) => { setLab(v); setPage(0) }} options={opts('All', labs)} width={150} /><Filter label="Result" value={status} onChange={(v) => { setStatus(v); setPage(0) }} options={opts('All', RESULTS)} width={190} /><span className="num ml-auto text-[12px] text-muted">{f.length} submissions</span>
        </div>
        {f.length === 0 ? <EmptyState icon={<Search size={18} />} title="No submissions match" text="Try a different search or clear a filter." action={<Button onClick={() => { setQ(''); setLab('All'); setStatus('All') }}>Clear filters</Button>} /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-[13px]">
            <thead><tr className="border-b border-line bg-sunken/60 text-left">{['When', 'Lab', 'Problem', 'Attempt', 'Result', 'Tests', 'Runtime'].map((h, i) => <th key={h} scope="col" className={cn('eyebrow px-3 py-2.5 font-medium', i === 0 && 'pl-4', i >= 5 && 'text-right')}>{h}</th>)}</tr></thead>
            <tbody>{f.slice(cur * PAGE, cur * PAGE + PAGE).map((r) => <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer border-b border-line last:border-0 hover:bg-hover/60"><td className="num whitespace-nowrap py-2.5 pl-4 pr-3 text-muted">{fmtDate(r.at.slice(0, 10))} · {r.at.slice(11)}</td><td className="px-3 text-ink2">{r.lab}</td><td className="px-3"><button onClick={(e) => { e.stopPropagation(); setOpen(r) }} className="font-medium hover:text-brandink">{r.problem}</button> <Badge tone={diffTone(r.diff)} className="ml-1">{r.diff}</Badge></td><td className="num px-3 text-muted">#{r.n}</td><td className="px-3"><Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge></td><td className="num px-3 text-right text-ink2">{r.status === 'Compile error' ? <span className="text-faint">not run</span> : <>{r.passed}<span className="text-faint">/{r.tests}</span></>}</td><td className="num px-3 text-right text-muted">{r.runtime ? `${r.runtime} ms` : '–'}</td></tr>)}</tbody></table></div>)}
        {f.length > PAGE && <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[12.5px] text-muted"><span className="num">{cur * PAGE + 1}–{Math.min(f.length, cur * PAGE + PAGE)} of {f.length}</span><div className="flex items-center gap-1"><Button size="sm" v="ghost" icon={<ChevronLeft size={14} />} aria-label="Previous page" disabled={cur === 0} onClick={() => setPage(cur - 1)} /><span className="num px-1">Page {cur + 1} of {pages}</span><Button size="sm" v="ghost" icon={<ChevronRight size={14} />} aria-label="Next page" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} /></div></div>}
      </Card>
      {open && <Detail row={open} onClose={() => setOpen(null)} />}
    </Page>
  )
}
