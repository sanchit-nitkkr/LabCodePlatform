'use client'
import { memo, useMemo, useState } from 'react'
import { Flag, Search, Sparkles } from 'lucide-react'
import { attemptsOfCell, probStats, stuStats, type Sim, type SimProblem, type Stu } from '@/services/sessions/mock/live-sim'
import { inputCls } from './forms'
import { Card, Dropdown, EmptyState, LiveDot, SectionHead, Button, cn } from './ui'
import { ACT_STYLE, CELLS, CELL_ORDER, EVT, EV_GROUPS, MATRIX_FILTERS, MATRIX_SORTS, activityOf, flagMask, matchFilter, pLabel, sortStudents, type Activity, type MatrixFilter, type MatrixSort } from './monitor-bits'

type Open = (sid: string, pi?: number) => void
const DIFF_DOT = { Easy: 'bg-ok', Medium: 'bg-warn', Hard: 'bg-err' } as const

type RowProps = { s: Stu; problems: SimProblem[]; mask: string; hotId: number; hotPi: number; act: Activity; showGroup: boolean; open: Open; solved: number; score: number; max: number }
const Row = memo(function Row({ s, problems, mask, hotId, hotPi, act, showGroup, open, solved, score, max }: RowProps) {
  return (
    <tr className="group">
      <th scope="row" className="sticky left-0 z-10 w-[208px] min-w-[208px] max-w-[208px] border-b border-line bg-surface p-0 text-left font-normal group-hover:bg-hover">
        {hotId > 0 && <span key={hotId} className="row-flash pointer-events-none absolute inset-0" />}
        <button onClick={() => open(s.id)} className="relative flex w-full items-center gap-2 py-1.5 pl-3 pr-2 text-left" title={`${s.name} · ${ACT_STYLE[act].label}`}>
          <span className={cn('size-1.5 shrink-0 rounded-full', ACT_STYLE[act].dot)} aria-label={ACT_STYLE[act].label} />
          <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-medium leading-tight text-ink hover:text-brandink">{s.name}</span><span className="block font-mono text-[10.5px] leading-tight text-faint">{s.roll}{showGroup && <span className="text-faint"> · {s.group}</span>}</span></span>
        </button>
      </th>
      {s.cells.map((c, pi) => {
        const m = CELLS[c.st], att = attemptsOfCell(c), flag = mask[pi] === '1'
        return (
          <td key={pi} className="border-b border-line/70 px-1 py-[3px] text-center group-hover:bg-hover/60">
            <button onClick={() => open(s.id, pi)} aria-label={`${s.name}, ${problems[pi].title}: ${m.label}${att ? `, ${att} attempt${att > 1 ? 's' : ''}` : ''}${c.ai ? `, ${c.ai} recorded AI request${c.ai > 1 ? 's' : ''}` : ''}${flag ? ', needs review' : ''}`}
              className={cn('relative mx-auto flex h-7 w-[60px] items-center justify-center gap-1 rounded-md border text-[11.5px] font-semibold transition-[transform,box-shadow] duration-150 hover:scale-[1.07] hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand', m.cls)}>
              {m.icon}{att > 0 && <span className="num">{att}</span>}
              {c.ai > 0 && <span className="absolute -right-[3px] -top-[3px] size-[8px] rounded-full bg-ai ring-2 ring-surface" />}
              {flag && <span className="absolute -left-[5px] -top-[5px] flex size-[14px] items-center justify-center rounded-full bg-surface text-warn ring-1 ring-warn/50"><Flag size={8} fill="currentColor" strokeWidth={1.5} /></span>}
              {pi === hotPi && hotId > 0 && <span key={hotId} className="cell-pulse pointer-events-none absolute inset-0 rounded-md" />}
            </button>
          </td>)
      })}
      <td className="num border-b border-line px-2 text-center text-[12px] group-hover:bg-hover/60"><span className={cn('font-medium', solved === problems.length ? 'text-ok' : 'text-ink2')}>{solved}</span><span className="text-faint">/{problems.length}</span></td>
      <td className="num border-b border-line px-2 pr-3 text-right text-[12px] text-muted group-hover:bg-hover/60"><span className="font-medium text-ink2">{score}</span><span className="text-faint">/{max}</span></td>
    </tr>
  )
})

export function Matrix({ sim, problems, students, open, showGroup }: { sim: Sim; problems: SimProblem[]; students: Stu[]; open: Open; showGroup: boolean }) {
  const [q, setQ] = useState(''), [filter, setFilter] = useState<MatrixFilter>('all'), [sort, setSort] = useState<MatrixSort>('roll')
  const P = problems.length, max = problems.reduce((a, p) => a + p.marks, 0)
  const cols = useMemo(() => problems.map((_, pi) => probStats(students, pi, sim.t)), [students, problems, sim.t])
  // Rows touched by the last few events get a short highlight; keyed by event id so each new event replays it.
  const hot = useMemo(() => { const m: Record<string, { id: number; pi: number }> = {}; for (const e of sim.events.slice(-4)) if (['accepted', 'wrong', 'compile', 'runtime', 'tle', 'start', 'ai-hint', 'ai-debug'].includes(e.kind)) m[e.sid] = { id: e.id, pi: e.pi ?? -1 }; return m }, [sim.events])
  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase()
    const f = students.filter((s) => (!ql || s.name.toLowerCase().includes(ql) || s.roll.toLowerCase().includes(ql)) && matchFilter(filter, s, sim, problems))
    return sortStudents(f, sort, problems, sim.t)
  }, [students, q, filter, sort, sim, problems])
  const reset = () => { setQ(''); setFilter('all') }
  return (
    <Card pad="p-0" aria-labelledby="matrix-title">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pb-3 pt-4">
        <div className="min-w-0"><div className="eyebrow mb-1">Progress matrix</div><h2 id="matrix-title" className="text-[15px] font-semibold tracking-[-0.01em]">Students by problem</h2></div>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted" aria-label="Legend">
          {CELL_ORDER.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('flex size-4 items-center justify-center rounded border [&>svg]:size-[10px]', CELLS[k].cls)}>{CELLS[k].icon}</span>{CELLS[k].label}</li>)}
          <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-ai" />AI help recorded</li>
          <li className="flex items-center gap-1.5"><span className="flex size-3.5 items-center justify-center rounded-full bg-surface text-warn ring-1 ring-warn/50"><Flag size={8} fill="currentColor" /></span>Needs review</li>
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-y border-line bg-sunken/40 px-4 py-2">
        <div className="relative w-full sm:w-52"><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><input aria-label="Search students in matrix" className={cn(inputCls(), 'h-8 pl-8')} placeholder="Search name or roll no." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Dropdown label="Show" value={filter} options={[...MATRIX_FILTERS]} onChange={(v) => setFilter(v as MatrixFilter)} width={190} />
        <Dropdown label="Sort" value={sort} options={[...MATRIX_SORTS]} onChange={(v) => setSort(v as MatrixSort)} width={190} />
        <span className="num ml-auto text-[12px] text-muted" aria-live="polite">{rows.length} of {students.length} students</span>
      </div>
      <div className="max-h-[640px] overflow-auto" tabIndex={0} aria-label="Progress matrix, scrollable">
        <table className="w-full border-separate border-spacing-0">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 w-[208px] min-w-[208px] border-b border-line bg-surface px-3 py-2 text-left text-[11.5px] font-medium text-muted">Student</th>
              {problems.map((p, pi) => { const c = cols[pi]; const n = Math.max(1, students.length); return (
                <th key={p.code} scope="col" className="sticky top-0 z-20 min-w-[76px] border-b border-line bg-surface px-1 py-2 text-center font-normal" title={`${p.title} · ${p.difficulty} · ${p.marks} marks`}>
                  <div className="flex items-center justify-center gap-1 text-[12px] font-semibold text-ink"><span className={cn('size-1.5 rounded-full', DIFF_DOT[p.difficulty])} />{pLabel(pi)}</div>
                  <div className="mx-auto max-w-[76px] truncate text-[10.5px] text-muted">{p.title}</div>
                  <div className="mx-auto mt-1 flex h-1 w-[60px] overflow-hidden rounded-full bg-sunken" aria-hidden>{CELL_ORDER.map((k) => <span key={k} className={CELLS[k].dot} style={{ width: `${(c.states[k] / n) * 100}%` }} />)}</div>
                  <div className="num mt-0.5 text-[10.5px] text-muted">{c.solved}<span className="text-faint">/{students.length}</span></div>
                </th>) })}
              <th scope="col" className="sticky top-0 z-20 w-14 border-b border-line bg-surface px-2 text-center text-[11.5px] font-medium text-muted">Solved</th>
              <th scope="col" className="sticky top-0 z-20 w-16 border-b border-line bg-surface px-2 pr-3 text-right text-[11.5px] font-medium text-muted">Score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => { const st = stuStats(s, problems, sim.t), h = hot[s.id]; return <Row key={s.id} s={s} problems={problems} mask={flagMask(sim, s.id, P)} hotId={h?.id ?? 0} hotPi={h?.pi ?? -1} act={activityOf(s, sim.t)} showGroup={showGroup} open={open} solved={st.solved} score={st.score} max={max} /> })}
          </tbody>
        </table>
        {rows.length === 0 && <EmptyState icon={<Search size={18} />} title="No students match" text="Change the filter or search to see more of the class." action={<Button size="sm" onClick={reset}>Clear filters</Button>} />}
      </div>
    </Card>
  )
}

export function Feed({ sim, problems, students, open, paused }: { sim: Sim; problems: SimProblem[]; students: Stu[]; open: Open; paused: boolean }) {
  const [g, setG] = useState<(typeof EV_GROUPS)[number]['value']>('all')
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students])
  const kinds = EV_GROUPS.find((x) => x.value === g)!.kinds
  const list = useMemo(() => sim.events.filter((e) => byId.has(e.sid) && (!kinds || (kinds as readonly string[]).includes(e.kind))).slice(-60).reverse(), [sim.events, byId, kinds])
  const rel = (at: number) => { const d = Math.max(0, sim.t - at); return d < 45 ? 'now' : d < 3600 ? `${Math.round(d / 60)}m` : `${Math.floor(d / 3600)}h` }
  return (
    <Card pad="p-0" className="flex min-h-0 flex-col xl:max-h-[854px]" aria-labelledby="feed-title">
      <div className="px-4 pt-4">
        <SectionHead className="mb-3" eyebrow="Activity" title={<span id="feed-title">Live feed</span>} right={<span className={cn('flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider', paused ? 'text-faint' : 'text-ok')}>{!paused && <LiveDot />}{paused ? 'Paused' : 'Streaming'}</span>} />
        <div role="tablist" aria-label="Feed filter" className="mb-3 flex gap-1">
          {EV_GROUPS.map((x) => <button key={x.value} role="tab" aria-selected={g === x.value} onClick={() => setG(x.value)} className={cn('rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors', g === x.value ? 'bg-brandsoft text-brandink' : 'text-muted hover:bg-hover hover:text-ink')}>{x.label}</button>)}
        </div>
      </div>
      <ul className="min-h-[200px] flex-1 divide-y divide-line overflow-y-auto border-t border-line" aria-live="off">
        {list.map((e) => { const s = byId.get(e.sid)!, v = EVT[e.kind], pl = e.pi !== undefined ? pLabel(e.pi) : ''; return (
          <li key={e.id} className="rise flex gap-2.5 px-4 py-2.5">
            <span className={cn('mt-[3px] shrink-0', v.tone)}>{v.icon}</span>
            <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-muted [overflow-wrap:anywhere]"><button onClick={() => open(s.id, e.pi)} className="font-medium text-ink hover:text-brandink hover:underline">{s.name}</button> {v.verb(pl, e.n)}{e.pi !== undefined && e.kind !== 'start' && <span className="text-faint"> · {problems[e.pi].title}</span>}</p>
            <span className="num shrink-0 pt-px text-[11px] text-faint">{rel(e.at)}</span>
          </li>) })}
        {list.length === 0 && <li className="px-4 py-10 text-center text-[12.5px] text-muted">Nothing here yet. Activity appears as students work.</li>}
      </ul>
      <div className="flex items-center gap-1.5 border-t border-line px-4 py-2.5 text-[11.5px] text-faint"><Sparkles size={11} className="text-ai" />AI entries are requests made inside LabCode.</div>
    </Card>
  )
}
