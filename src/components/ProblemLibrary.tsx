'use client'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import type { CourseCatalog } from '@/services/courses/types'
import { createPortal } from 'react-dom'
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Copy, Eye, FileUp, MoreHorizontal, Pencil, Plus, Search, SearchX, Trash2, Upload, X, BookOpen, Trophy, Layers, Gauge } from 'lucide-react'
import { fmtDate } from '@/lib/problem-types'
import { type Diff } from '@/services/shared/types'
import { type Problem, type ProblemStatus } from '@/services/assignments/types'
import { deleteProblems, duplicateProblem, importProblems, setProblemsStatus } from '@/services/assignments/actions'
import { useApp } from '@/lib/store'
import { Badge, Button, Card, Dropdown, EmptyState, Page, ProgressBar, Skeleton, Tip, cn, diffTone } from '@/components/ui'
import { Checkbox, Drawer, Modal } from '@/components/forms'
import { ProblemPreview } from '@/components/ProblemPreview'

const DIFFS: Diff[] = ['Easy', 'Medium', 'Hard']
const DIFF_BG: Record<Diff, string> = { Easy: 'var(--ok)', Medium: 'var(--warn)', Hard: 'var(--err)' }
const STATUS_TONE = { Published: 'ok', Draft: 'warn', Archived: 'neutral' } as const
const PAGE = 10
type SortKey = 'title' | 'difficulty' | 'tests' | 'assigned' | 'acceptance' | 'attempts' | 'solveMin' | 'modified' | 'status'
const val = (p: Problem, k: SortKey): number | string | null => k === 'tests' ? p.tests.length : k === 'difficulty' ? DIFFS.indexOf(p.difficulty) : k === 'title' || k === 'status' || k === 'modified' ? p[k] : p[k]

/* Row action menu rendered in a portal so the scrolling table never clips it. */
function RowMenu({ p, onAct }: { p: Problem; onAct: (a: 'view' | 'edit' | 'dup' | 'archive' | 'delete') => void }) {
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.current?.focus() } }
    addEventListener('resize', close); addEventListener('keydown', key); document.getElementById('main')?.addEventListener('scroll', close)
    return () => { removeEventListener('resize', close); removeEventListener('keydown', key); document.getElementById('main')?.removeEventListener('scroll', close) }
  }, [pos])
  const items = [
    { k: 'view', l: 'View problem', i: Eye }, { k: 'edit', l: 'Edit', i: Pencil }, { k: 'dup', l: 'Duplicate', i: Copy },
    { k: 'archive', l: p.status === 'Archived' ? 'Restore from archive' : 'Archive', i: p.status === 'Archived' ? ArchiveRestore : Archive }, { k: 'delete', l: 'Delete', i: Trash2, danger: true },
  ] as const
  return (
    <>
      <button ref={btn} aria-label={`Actions for ${p.title}`} aria-haspopup="menu" aria-expanded={!!pos} onClick={(e) => { e.stopPropagation(); const r = btn.current!.getBoundingClientRect(); setPos(pos ? null : { x: r.right, y: r.bottom, up: r.bottom + 220 > innerHeight }) }} className={cn('rounded-md p-1.5 text-muted transition-colors hover:bg-hover hover:text-ink', pos && 'bg-hover text-ink')}><MoreHorizontal size={16} /></button>
      {pos && createPortal(<>
        <div className="fixed inset-0 z-[60]" onClick={() => setPos(null)} />
        <div role="menu" className="pop fixed z-[61] w-[192px] rounded-xl border border-line bg-surface p-1" style={{ left: pos.x - 192, top: pos.up ? undefined : pos.y + 4, bottom: pos.up ? innerHeight - pos.y + 36 : undefined, boxShadow: 'var(--pop-shadow)' }}
          onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const it = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]')]; const i = it.indexOf(document.activeElement as HTMLElement); it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length].focus() } }} ref={(el) => el?.querySelector<HTMLElement>('[role=menuitem]')?.focus()}>
          {items.map((it, k) => <div key={it.k}>{it.k === 'delete' && <div className="my-1 border-t border-line" />}<button role="menuitem" onClick={(e) => { e.stopPropagation(); setPos(null); onAct(it.k) }} className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] hover:bg-hover focus:bg-hover focus:outline-none', 'danger' in it && it.danger ? 'text-err' : 'text-ink2')}><it.i size={14} className={'danger' in it && it.danger ? '' : 'text-faint'} />{it.l}</button></div>)}
        </div></>, document.body)}
    </>
  )
}

function Metrics({ list }: { list: Problem[] }) {
  const by = (s: ProblemStatus) => list.filter((p) => p.status === s).length
  const cnt = (d: Diff) => list.filter((p) => p.difficulty === d).length
  const rated = list.filter((p) => p.acceptance !== null)
  const avgAcc = rated.length ? Math.round(rated.reduce((a, p) => a + p.acceptance!, 0) / rated.length) : null
  const accBy = (d: Diff) => { const r = rated.filter((p) => p.difficulty === d); return r.length ? Math.round(r.reduce((a, p) => a + p.acceptance!, 0) / r.length) : null }
  const top = [...list].sort((a, b) => b.assigned - a.assigned)[0]
  const subjects = top ? new Set(list.filter((p) => p.id === top.id).map((p) => p.subject)).size : 0
  const total = list.length || 1
  return (
    <section aria-label="Library summary" className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1.05fr_1.2fr_1.1fr_1.15fr]">
      <Card>
        <div className="flex items-center justify-between text-[12px] text-muted"><span className="flex items-center gap-1.5"><BookOpen size={13} className="text-faint" />Total problems</span></div>
        <div className="num mt-2.5 text-[34px] font-semibold leading-none tracking-[-0.03em]">{list.length}</div>
        <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${by('Published')} published, ${by('Draft')} draft, ${by('Archived')} archived`}>{([['Published', 'var(--ok)'], ['Draft', 'var(--warn)'], ['Archived', 'var(--line-2)']] as const).map(([s, c]) => <span key={s} style={{ width: (by(s) / total) * 100 + '%', background: c }} />)}</div>
        <div className="mt-2.5 flex gap-3 text-[11.5px] text-muted">{(['Published', 'Draft', 'Archived'] as const).map((s) => <span key={s} className="flex items-center gap-1.5"><span className="num font-medium text-ink">{by(s)}</span>{s.toLowerCase()}</span>)}</div>
      </Card>
      <Card>
        <div className="flex items-center gap-1.5 text-[12px] text-muted"><Layers size={13} className="text-faint" />By difficulty</div>
        <div className="mt-3 grid grid-cols-3 gap-3">{DIFFS.map((d) => <div key={d}><div className="num text-[26px] font-semibold leading-none tracking-[-0.02em]">{cnt(d)}</div><div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-muted"><span className="size-1.5 rounded-full" style={{ background: DIFF_BG[d] }} />{d}</div></div>)}</div>
        <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">{DIFFS.map((d) => <span key={d} style={{ width: (cnt(d) / total) * 100 + '%', background: DIFF_BG[d] }} />)}</div>
      </Card>
      <Card>
        <div className="flex items-center gap-1.5 text-[12px] text-muted"><Gauge size={13} className="text-faint" />Average acceptance</div>
        <div className="num mt-2.5 text-[34px] font-semibold leading-none tracking-[-0.03em]">{avgAcc ?? '–'}{avgAcc !== null && <span className="text-[17px] font-medium text-muted">%</span>}</div>
        <div className="mt-3.5 space-y-1.5">{DIFFS.map((d) => { const v = accBy(d); return <div key={d} className="grid grid-cols-[48px_1fr_28px] items-center gap-2 text-[11.5px] text-muted"><span>{d}</span><ProgressBar value={v ?? 0} tone="brand" h={4} /><span className="num text-right text-ink2">{v ?? '–'}</span></div> })}</div>
      </Card>
      <Card className="flex flex-col">
        <div className="flex items-center gap-1.5 text-[12px] text-muted"><Trophy size={13} className="text-faint" />Most assigned</div>
        {top ? <><div className="mt-2.5 text-[15px] font-semibold leading-snug tracking-[-0.01em]">{top.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5"><span className="font-mono text-[11px] text-faint">{top.id}</span><Badge tone={diffTone(top.difficulty)}>{top.difficulty}</Badge></div>
          <div className="mt-auto flex items-end justify-between pt-3"><div><span className="num text-[26px] font-semibold leading-none tracking-[-0.02em]">{top.assigned}</span><span className="ml-1.5 text-[12px] text-muted">lab sessions</span></div><span className="text-[11.5px] text-faint">{top.acceptance ?? '–'}% accepted</span></div></> : <p className="mt-3 text-[13px] text-muted">No problems yet.</p>}
        {void subjects}
      </Card>
    </section>
  )
}

export function ProblemLibrary({ problems, viewCode, catalog }: { problems: Problem[]; viewCode?: string; catalog: CourseCatalog }) {
  const { nav, toast, refresh } = useApp()
  const [pending, start] = useTransition()
  const loading = false
  const [q, setQ] = useState(''); const [diff, setDiff] = useState('All difficulties'); const [subj, setSubj] = useState('All subjects'); const [topic, setTopic] = useState('All topics'); const [status, setStatus_] = useState('All statuses')
  const [sort, setSort] = useState<{ k: SortKey; d: 1 | -1 }>({ k: 'modified', d: -1 })
  const [page, setPage] = useState(1); const [sel, setSel] = useState<string[]>([])
  const [viewing, setViewing] = useState<string | null>(viewCode ?? null)
  const [confirm, setConfirm] = useState<{ ids: string[]; kind: 'delete' | 'archive' } | null>(null)
  const [imp, setImp] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === '/' && !/input|textarea|select/i.test((e.target as HTMLElement).tagName)) { e.preventDefault(); search.current?.focus() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  useEffect(() => setPage(1), [q, diff, subj, topic, status])
  useEffect(() => setViewing(viewCode ?? null), [viewCode])

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    const rows = problems.filter((p) => (!t || [p.title, p.id, p.topic, p.subject, ...p.tags].join(' ').toLowerCase().includes(t)) && (diff.startsWith('All') || p.difficulty === diff) && (subj.startsWith('All') || p.subject === subj) && (topic.startsWith('All') || p.topic === topic) && (status.startsWith('All') || p.status === status))
    return rows.sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); if (x === y) return 0; if (x === null) return 1; if (y === null) return -1; return (x > y ? 1 : -1) * sort.d })
  }, [problems, q, diff, subj, topic, status, sort])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE)); const cur = Math.min(page, pages)
  const rows = filtered.slice((cur - 1) * PAGE, cur * PAGE)
  const filtering = !!q || !diff.startsWith('All') || !subj.startsWith('All') || !topic.startsWith('All') || !status.startsWith('All')
  const clear = () => { setQ(''); setDiff('All difficulties'); setSubj('All subjects'); setTopic('All topics'); setStatus_('All statuses') }
  const allOnPage = rows.length > 0 && rows.every((r) => sel.includes(r.id))
  const viewed = problems.find((p) => p.id === viewing)

  const fail = (r: { errors?: Record<string, string>; message?: string }) => toast(r.errors?._form ?? r.message ?? 'Something went wrong', { kind: 'error' })
  const act = (p: Problem, a: 'view' | 'edit' | 'dup' | 'archive' | 'delete') => {
    if (a === 'view') setViewing(p.id)
    else if (a === 'edit') nav(`/problems/${p.id}/edit`)
    else if (a === 'dup') start(async () => { const r = await duplicateProblem(p.id); if (r.ok) { toast(r.message ?? 'Duplicated', { action: { label: 'Edit', to: `/problems/${r.code}/edit` } }); refresh() } else fail(r) })
    else if (a === 'archive') { if (p.status === 'Archived') start(async () => { const r = await setProblemsStatus([p.id], 'Published'); if (r.ok) { toast(r.message ?? `Restored “${p.title}”`); refresh() } else fail(r) }); else setConfirm({ ids: [p.id], kind: 'archive' }) }
    else setConfirm({ ids: [p.id], kind: 'delete' })
  }
  const doConfirm = () => {
    if (!confirm) return
    const { ids, kind } = confirm
    const n = ids.length, name = n === 1 ? `“${problems.find((p) => p.id === ids[0])?.title}”` : `${n} problems`
    const wasPublished = ids.filter((id) => problems.find((p) => p.id === id)?.status === 'Published')
    start(async () => {
      const r = kind === 'delete' ? await deleteProblems(ids) : await setProblemsStatus(ids, 'Archived')
      setConfirm(null)
      if (!r.ok) { fail(r); return }
      toast(kind === 'delete' ? `Deleted ${name}` : `Archived ${name}`, kind === 'archive' && wasPublished.length ? { action: { label: 'Undo', run: () => start(async () => { await setProblemsStatus(wasPublished, 'Published'); refresh() }) } } : undefined)
      setSel((s) => s.filter((x) => !ids.includes(x))); if (viewing && ids.includes(viewing)) setViewing(null); refresh()
    })
  }
  const cp = confirm ? problems.filter((p) => confirm.ids.includes(p.id)) : []
  const assignedSum = cp.reduce((a, p) => a + p.assigned, 0)

  const Th = ({ k, children, right, className }: { k?: SortKey; children?: React.ReactNode; right?: boolean; className?: string }) => {
    const on = k && sort.k === k
    return <th scope="col" aria-sort={on ? (sort.d === 1 ? 'ascending' : 'descending') : undefined} className={cn('whitespace-nowrap border-b border-line bg-sunken/60 px-3 py-2.5 text-left font-medium first:pl-4 last:pr-4', right && 'text-right', className)}>
      {k ? <button onClick={() => setSort(on ? { k, d: (sort.d * -1) as 1 | -1 } : { k, d: k === 'title' ? 1 : -1 })} className={cn('eyebrow inline-flex items-center gap-1 hover:!text-ink', right && 'flex-row-reverse', on && '!text-ink')}>{children}{on ? (sort.d === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <span className="w-[11px]" />}</button> : <span className="eyebrow">{children}</span>}</th>
  }

  return (
    <Page className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="eyebrow">Teaching · Content</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Problem Library</h1><p className="mt-1.5 text-[13.5px] text-muted">Create, curate and reuse programming problems for your lab sessions.</p></div>
        <div className="flex items-center gap-2"><Button icon={<Upload size={14} />} onClick={() => setImp(true)}>Bulk import</Button><Button v="primary" icon={<Plus size={14} />} onClick={() => nav('/problems/new')}>Create problem</Button></div>
      </header>

      {loading ? <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[132px]" />)}</div> : <Metrics list={problems} />}

      <Card pad="p-0" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-[320px]"><Search size={14} className="absolute left-3 text-faint" /><input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, ID, topic or tag" aria-label="Search problems" className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-8 text-[13px] placeholder:text-faint hover:border-line2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" />{q ? <button aria-label="Clear search" onClick={() => setQ('')} className="absolute right-2 rounded p-0.5 text-faint hover:text-ink"><X size={13} /></button> : <kbd className="absolute right-2 rounded border border-line bg-sunken px-1 font-mono text-[10px] text-faint">/</kbd>}</label>
          <Dropdown label="Difficulty" value={diff} onChange={setDiff} options={['All difficulties', ...DIFFS].map((v) => ({ value: v, label: v.replace('All difficulties', 'All') }))} width={160} />
          <Dropdown label="Subject" value={subj} onChange={setSubj} options={['All subjects', ...catalog.subjects].map((v) => ({ value: v, label: v.replace('All subjects', 'All') }))} width={210} />
          <Dropdown label="Topic" value={topic} onChange={setTopic} options={['All topics', ...catalog.topics].map((v) => ({ value: v, label: v.replace('All topics', 'All') }))} width={200} />
          <Dropdown label="Status" value={status} onChange={setStatus_} options={['All statuses', 'Published', 'Draft', 'Archived'].map((v) => ({ value: v, label: v.replace('All statuses', 'All') }))} width={160} />
          {filtering && <Button v="ghost" size="sm" onClick={clear} icon={<X size={12} />}>Clear</Button>}
          <span className="num ml-auto text-[12px] text-muted" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'problem' : 'problems'}</span>
        </div>
        {sel.length > 0 && <div className="flex items-center gap-3 border-b border-brandline bg-brandsoft px-4 py-2 text-[13px]"><span className="font-medium text-brandink">{sel.length} selected</span><Button size="sm" icon={<Archive size={13} />} onClick={() => setConfirm({ ids: sel, kind: 'archive' })}>Archive</Button><Button size="sm" icon={<Trash2 size={13} />} onClick={() => setConfirm({ ids: sel, kind: 'delete' })}>Delete</Button><button onClick={() => setSel([])} className="ml-auto text-[12px] font-medium text-brandink hover:underline">Clear selection</button></div>}

        {loading ? <div className="space-y-3 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-9" />)}</div>
          : problems.length === 0 ? <EmptyState icon={<BookOpen size={18} />} title="Your library is empty" text="Create your first problem to start building lab sessions." action={<Button v="primary" icon={<Plus size={14} />} onClick={() => nav('/problems/new')}>Create problem</Button>} />
          : filtered.length === 0 ? <EmptyState icon={<SearchX size={18} />} title="No problems match" text={q ? `Nothing matches “${q}” with the current filters.` : 'No problems match the current filters.'} action={<Button onClick={clear}>Clear filters</Button>} />
          : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-[13px]">
              <thead><tr>
                <Th className="w-9"><Checkbox checked={allOnPage} indeterminate={!allOnPage && rows.some((r) => sel.includes(r.id))} onChange={() => setSel(allOnPage ? sel.filter((s) => !rows.some((r) => r.id === s)) : [...new Set([...sel, ...rows.map((r) => r.id)])])} label="Select all on page" /></Th>
                <Th k="title">Problem</Th><Th>Subject · Topic</Th><Th k="difficulty">Difficulty</Th><Th k="tests" right>Tests</Th><Th k="assigned" right>Assigned</Th><Th k="acceptance">Acceptance</Th><Th k="attempts" right>Attempts</Th><Th k="solveMin" right>Avg time</Th><Th k="modified">Modified</Th><Th k="status">Status</Th><Th className="w-10"><span className="sr-only">Actions</span></Th>
              </tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} onClick={() => setViewing(p.id)} className={cn('group cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-hover/60', sel.includes(p.id) && 'bg-brandsoft/40', p.status === 'Archived' && 'text-muted')}>
                    <td className="py-2.5 pl-4 pr-3"><Checkbox checked={sel.includes(p.id)} onChange={() => setSel((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} label={`Select ${p.title}`} /></td>
                    <td className="px-3 py-2.5"><button onClick={(e) => { e.stopPropagation(); setViewing(p.id) }} className="block max-w-[250px] truncate text-left font-medium text-ink hover:text-brandink">{p.title}</button><span className="font-mono text-[11px] text-faint">{p.id}</span></td>
                    <td className="px-3 py-2.5"><div className="max-w-[170px] truncate text-ink2">{p.subject.replace(' Lab', '')}</div><div className="text-[12px] text-muted">{p.topic}</div></td>
                    <td className="px-3 py-2.5"><Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge></td>
                    <td className="num px-3 py-2.5 text-right">{p.tests.length}</td>
                    <td className="num px-3 py-2.5 text-right">{p.assigned || <span className="text-faint">0</span>}</td>
                    <td className="px-3 py-2.5">{p.acceptance === null ? <span className="text-faint">–</span> : <div className="flex items-center gap-2"><span className="num w-8 font-medium">{p.acceptance}%</span><ProgressBar className="w-14" value={p.acceptance} tone={p.acceptance >= 65 ? 'ok' : p.acceptance >= 45 ? 'warn' : 'err'} /></div>}</td>
                    <td className="num px-3 py-2.5 text-right">{p.attempts ?? <span className="text-faint">–</span>}</td>
                    <td className="num px-3 py-2.5 text-right">{p.solveMin === null ? <span className="text-faint">–</span> : p.solveMin + 'm'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{fmtDate(p.modified)}</td>
                    <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge></td>
                    <td className="py-2 pl-1 pr-3"><RowMenu p={p} onAct={(a) => act(p, a)} /></td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
        {!loading && filtered.length > 0 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[12px] text-muted">
            <span>Showing <span className="num font-medium text-ink">{(cur - 1) * PAGE + 1}–{Math.min(cur * PAGE, filtered.length)}</span> of <span className="num">{filtered.length}</span></span>
            <div className="flex items-center gap-1"><Button size="sm" v="ghost" disabled={cur === 1} onClick={() => setPage(cur - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Button><span className="num px-2">{cur} / {pages}</span><Button size="sm" v="ghost" disabled={cur === pages} onClick={() => setPage(cur + 1)} aria-label="Next page"><ChevronRight size={14} /></Button></div>
          </div>)}
      </Card>

      <Drawer open={!!viewed} onClose={() => { setViewing(null); if (viewCode) nav('/problems') }} width={620} title={viewed?.title ?? ''} subtitle={viewed && <span className="flex flex-wrap items-center gap-2"><span className="font-mono text-[12px]">{viewed.id}</span><Badge tone={STATUS_TONE[viewed.status]}>{viewed.status}</Badge><span>{viewed.subject} · {fmtDate(viewed.modified)}</span></span>}
        footer={viewed && <><Button v="primary" icon={<Pencil size={14} />} onClick={() => nav(`/problems/${viewed.id}/edit`)}>Edit problem</Button><Button icon={<Copy size={14} />} onClick={() => act(viewed, 'dup')}>Duplicate</Button><Button className="ml-auto" v="ghost" onClick={() => act(viewed, 'archive')} icon={viewed.status === 'Archived' ? <ArchiveRestore size={14} /> : <Archive size={14} />}>{viewed.status === 'Archived' ? 'Restore' : 'Archive'}</Button></>}>
        {viewed && <>
          <div className="grid grid-cols-4 divide-x divide-line border-b border-line bg-surface">{[['Assigned', viewed.assigned ? viewed.assigned + '×' : '–'], ['Acceptance', viewed.acceptance === null ? '–' : viewed.acceptance + '%'], ['Avg attempts', viewed.attempts ?? '–'], ['Avg time', viewed.solveMin === null ? '–' : viewed.solveMin + 'm']].map(([k, v]) => <div key={k} className="px-4 py-3"><div className="text-[11.5px] text-muted">{k}</div><div className="num mt-0.5 text-[17px] font-semibold tracking-[-0.01em]">{v}</div></div>)}</div>
          <div className="p-5"><div className="eyebrow mb-3">Student view</div><ProblemPreview p={viewed} aiModes={catalog.problemAiModes} /></div></>}
      </Drawer>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.kind === 'delete' ? `Delete ${cp.length === 1 ? 'problem' : cp.length + ' problems'}?` : `Archive ${cp.length === 1 ? 'problem' : cp.length + ' problems'}?`}
        description={confirm?.kind === 'delete' ? 'This permanently removes the problem and its test cases.' : 'Archived problems stay in past sessions but can’t be assigned to new ones.'}
        footer={<><Button onClick={() => setConfirm(null)} data-autofocus>Cancel</Button><Button v="primary" disabled={pending || (confirm?.kind === 'delete' && assignedSum > 0)} className={confirm?.kind === 'delete' ? '!bg-err' : ''} onClick={doConfirm}>{confirm?.kind === 'delete' ? 'Delete' : 'Archive'}</Button></>}>
        <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line bg-sunken/50 p-2.5">{cp.map((p) => <li key={p.id} className="flex items-center justify-between text-[13px]"><span className="truncate">{p.title}</span><span className="ml-3 font-mono text-[11px] text-faint">{p.id}</span></li>)}</ul>
        {assignedSum > 0 && <p className={cn('mt-3 rounded-lg px-3 py-2 text-[12.5px]', confirm?.kind === 'delete' ? 'bg-warnsoft text-warn' : 'bg-sunken text-muted')}>{confirm?.kind === 'delete' ? `Used in ${assignedSum} lab session${assignedSum > 1 ? 's' : ''}, so it can’t be deleted. Archive it instead to keep session history intact.` : `Used in ${assignedSum} lab session${assignedSum > 1 ? 's' : ''}. Scheduled sessions must have it removed first.`}</p>}
      </Modal>
      <ImportModal open={imp} onClose={() => setImp(false)} onImport={(titles) => start(async () => { const r = await importProblems(titles); setImp(false); if (r.ok) { toast(r.message ?? 'Imported'); refresh() } else fail(r) })} />
    </Page>
  )
}

function ImportModal({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (titles: string[]) => void }) {
  const [file, setFile] = useState<{ name: string; size: number; titles: string[] } | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setFile(null); setErr('') } }, [open])
  const pick = async (f?: File) => {
    if (!f) return
    if (!/\.(csv|zip|json)$/i.test(f.name)) { setErr('Unsupported file. Use a .csv, .json or .zip file.'); setFile(null); return }
    setErr('')
    let titles = ['Imported problem 1', 'Imported problem 2', 'Imported problem 3']
    if (/\.csv$/i.test(f.name)) titles = (await f.text()).split('\n').slice(1).map((l) => l.split(',')[0].replace(/"/g, '').trim()).filter(Boolean)
    if (!titles.length) { setErr('No problem rows found. The first column should be the title.'); setFile(null); return }
    setFile({ name: f.name, size: f.size, titles })
  }
  return (
    <Modal open={open} onClose={onClose} width={520} title="Bulk import problems" description="Import titles as drafts, then complete them in the editor."
      footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" disabled={!file} onClick={() => file && onImport(file.titles)}>{file ? `Import ${file.titles.length} drafts` : 'Import'}</Button></>}>
      <label className={cn('flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors hover:border-brand hover:bg-brandsoft/40', err ? 'border-err' : 'border-line2')}>
        <FileUp className="mb-2 text-brandink" size={22} /><span className="text-[13px] font-medium text-ink">{file ? file.name : 'Choose a file or drop it here'}</span><span className="mt-1 text-[12px] text-muted">{file ? `${(file.size / 1024).toFixed(1)} KB · ${file.titles.length} problems detected` : 'CSV (title in first column), JSON or ZIP'}</span>
        <input type="file" className="sr-only" accept=".csv,.json,.zip" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {err && <p role="alert" className="mt-2 text-[12px] text-err">{err}</p>}
      {file && <ul className="mt-3 max-h-36 space-y-1 overflow-y-auto text-[13px]">{file.titles.slice(0, 20).map((t, i) => <li key={i} className="flex items-center gap-2"><span className="font-mono text-[11px] text-faint">{String(i + 1).padStart(2, '0')}</span>{t}</li>)}</ul>}
      <p className="mt-3 text-[12px] text-faint">Prototype: only titles are read from the file.</p>
    </Modal>
  )
}
void Tip
