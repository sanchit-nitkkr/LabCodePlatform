'use client'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import type { CourseCatalog } from '@/services/courses/types'
import Link from 'next/link'
import { AlertCircle, ArrowDown, ArrowLeft, ArrowUp, Brain, CalendarClock, Check, ChevronDown, Clock, Eye, GripVertical, ListChecks, Play, Plus, Save, Search, ShieldCheck, TriangleAlert, Users, X } from 'lucide-react'
import { useApp } from '@/lib/store'
import { fmtDuration, findConflicts, toMin, validateTiming, type Conflict } from '@/lib/session-validation'
import { DEFAULT_SETTINGS, fmtDay, todayStr } from '@/lib/session-types'
import { type Session, type SessionSettings } from '@/services/sessions/types'
import { type StudentSummary } from '@/services/students/types'
import { type ProblemSummary } from '@/services/assignments/types'
import { saveSession } from '@/services/sessions/actions'
import { Avatar, Badge, Button, Card, EmptyState, Page, diffTone, cn } from './ui'
import { Checkbox, Field, Modal, NumberField, Select, Toggle, inputCls } from './forms'
import { Markdown } from './Markdown'

const STEPS = [{ t: 'Session details', d: 'When and who' }, { t: 'Participants', d: 'Cohort and students' }, { t: 'Assign problems', d: 'From the library' }, { t: 'Review & configure', d: 'Rules and policies' }] as const
const addDays = (s: string, n: number) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
const stepOf = (k: string) => (['title', 'date', 'startTime', 'endTime'].includes(k) ? 0 : k === 'participants' ? 1 : k === 'problems' || k.startsWith('marks-') ? 2 : -1)
const COLORS = ['#4f46e5', '#0e8f9c', '#d97706', '#ec4899', '#8239d9', '#16a34a']

type Props = { mode: 'create' | 'edit'; initial?: Session; problems: ProblemSummary[]; students: StudentSummary[]; sessions: Session[]; catalog: CourseCatalog }

export function SessionWizard({ mode, initial, problems, students, sessions, catalog }: Props) {
  const { nav, toast } = useApp()
  const [pending, start] = useTransition()
  const [step, setStep] = useState(0)
  const [tried, setTried] = useState<Record<number, boolean>>({})
  const [serverErr, setServerErr] = useState<Record<string, string>>({})
  const [f, setF] = useState({ title: initial?.title ?? '', subject: initial?.subject ?? catalog.subjects[0], teacher: initial?.teacher ?? catalog.teachers[0], date: initial?.date ?? '', startTime: initial?.startTime ?? '10:00', endTime: initial?.endTime ?? '12:00' })
  const [c, setC] = useState({ academicYear: initial?.academicYear ?? catalog.academicYears[0], branch: initial?.branch ?? 'MCA', semester: initial?.semester ?? 'Semester 2', group: initial?.group ?? 'G1' })
  const cohortStudents = useMemo(() => students.filter((s) => s.academicYear === c.academicYear && s.branch === c.branch && s.semester === c.semester && s.group === c.group), [students, c])
  const [excluded, setExcluded] = useState<string[]>(() => (initial ? students.filter((s) => s.academicYear === initial.academicYear && s.branch === initial.branch && s.semester === initial.semester && s.group === initial.group && !initial.participantIds.includes(s.id)).map((s) => s.id) : []))
  const [picked, setPicked] = useState<{ id: string; marks: number }[]>(() => initial?.problems.map((p) => ({ id: p.id, marks: p.marks })) ?? [])
  const [settings, setSettings] = useState<SessionSettings>(initial?.settings ?? DEFAULT_SETTINGS)
  const [sq, setSq] = useState(''); const [pq, setPq] = useState(''); const [topic, setTopic] = useState('All topics'); const [diff, setDiff] = useState('All'); const [onlySubject, setOnlySubject] = useState(true)
  const [open, setOpen] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null)
  const [dlg, setDlg] = useState<null | 'start' | 'schedule' | 'leave'>(null)
  const today = todayStr()
  const snap = useRef('')
  useEffect(() => { if (mode === 'create' && !f.date) setF((x) => ({ ...x, date: addDays(todayStr(), 1) })) }, [mode, f.date])
  useEffect(() => { if (f.date && !snap.current) snap.current = JSON.stringify([f, c, excluded, picked, settings]) }, [f, c, excluded, picked, settings])
  const dirty = !!snap.current && snap.current !== JSON.stringify([f, c, excluded, picked, settings])
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h) }, [dirty])

  const chosen = cohortStudents.filter((s) => !excluded.includes(s.id))
  const dur = (() => { const a = toMin(f.startTime), b = toMin(f.endTime); return a !== null && b !== null && b > a ? b - a : 0 })()
  const info = (id: string) => problems.find((p) => p.id === id) ?? initial?.problems.find((p) => p.id === id)
  const totalMarks = picked.reduce((a, p) => a + (Number.isFinite(p.marks) ? p.marks : 0), 0)
  const conflicts: Conflict[] = useMemo(() => findConflicts({ code: initial?.id, date: f.date, startTime: f.startTime, endTime: f.endTime, group: c.group, branch: c.branch, semester: c.semester, teacher: f.teacher }, sessions.map((s) => ({ code: s.id, title: s.title, status: s.status, date: s.date, startTime: s.startTime, endTime: s.endTime, group: s.group, branch: s.branch, semester: s.semester, teacher: s.teacher }))), [f, c, sessions, initial?.id])

  const errs = useMemo(() => {
    const e: Record<string, string> = {}
    if (f.title.trim().length < 3) e.title = 'Give the session a title (3+ characters).'
    Object.assign(e, validateTiming({ date: f.date, startTime: f.startTime, endTime: f.endTime }, today, { allowPast: mode === 'edit' && initial?.status === 'Live' }))
    if (!e.date && !e.startTime && f.date === today && toMin(f.startTime)! < nowMin()) e.startTime = 'This start time has already passed today.'
    if (!chosen.length) e.participants = cohortStudents.length ? 'Select at least one participant.' : 'This cohort has no students. Choose another group.'
    if (!picked.length) e.problems = 'Assign at least one problem.'
    picked.forEach((p) => { if (!Number.isInteger(p.marks) || p.marks < 1 || p.marks > 100) e[`marks-${p.id}`] = 'Marks must be 1–100.' })
    return { ...e, ...serverErr } as Record<string, string>
  }, [f, chosen.length, cohortStudents.length, picked, today, serverErr, mode, initial])
  const stepErrs = (s: number) => Object.keys(errs).filter((k) => stepOf(k) === s)
  const show = (k: string) => (tried[stepOf(k)] ? errs[k] : undefined)
  const next = () => { setTried((t) => ({ ...t, [step]: true })); if (stepErrs(step).length) { toast('Fix the highlighted fields to continue', { kind: 'error' }); return } setStep(step + 1) }
  const goto = (s: number) => { if (s <= step) setStep(s); else { for (let i = step; i < s; i++) { setTried((t) => ({ ...t, [i]: true })); if (stepErrs(i).length) { setStep(i); return } } setStep(s) } }

  const submit = (intent: 'draft' | 'schedule' | 'start' | 'save') => {
    setDlg(null)
    if (intent === 'draft' && errs.title) { setTried((t) => ({ ...t, 0: true })); setStep(0); toast('Add a title to save a draft', { kind: 'error' }); return }
    if (intent !== 'draft') for (let i = 0; i < 3; i++) { if (intent === 'start' && i === 0 && !errs.title && !errs.endTime) continue; if (stepErrs(i).length) { if (intent === 'start' && i === 0 && !errs.title && stepErrs(i).every((k) => k === 'date' || k === 'startTime')) continue; setTried((t) => ({ ...t, [i]: true })); setStep(i); toast('Fix the highlighted fields first', { kind: 'error' }); return } }
    start(async () => {
      const r = await saveSession({ code: initial?.id, ...f, ...c, participantIds: chosen.map((s) => s.id), problems: picked.map((p) => ({ code: p.id, marks: p.marks })), settings, intent })
      if (r.ok) { snap.current = JSON.stringify([f, c, excluded, picked, settings]); toast(r.message ?? 'Saved', { action: { label: intent === 'start' ? 'Monitor' : 'View', to: intent === 'start' ? '/monitoring' : `/sessions/${r.code}` } }); nav(`/sessions/${r.code}`); return }
      const { _form, ...field } = r.errors
      setServerErr(field)
      const first = Object.keys(field).map(stepOf).filter((x) => x >= 0).sort()[0]
      if (first !== undefined) { setTried((t) => ({ ...t, [first]: true })); setStep(first) }
      toast(_form ?? field.status ?? Object.values(field)[0] ?? r.message ?? 'Couldn’t save the session', { kind: 'error' })
    })
  }
  const setField = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setServerErr({}); setF((x) => ({ ...x, [k]: v })) }
  const setCohort = (p: Partial<typeof c>) => { setServerErr({}); setC((x) => ({ ...x, ...p })); setExcluded([]) }

  const library = useMemo(() => { const t = pq.trim().toLowerCase(); return problems.filter((p) => (!t || `${p.title} ${p.id} ${p.topic}`.toLowerCase().includes(t)) && (topic.startsWith('All') || p.topic === topic) && (diff === 'All' || p.difficulty === diff) && (!onlySubject || p.subject === f.subject)) }, [problems, pq, topic, diff, onlySubject, f.subject])
  const toggleProblem = (p: ProblemSummary) => { setServerErr({}); setPicked((x) => (x.some((y) => y.id === p.id) ? x.filter((y) => y.id !== p.id) : [...x, { id: p.id, marks: p.marks }])) }
  const move = (from: number, to: number) => setPicked((x) => { if (to < 0 || to >= x.length || from === to) return x; const a = [...x]; const [m] = a.splice(from, 1); a.splice(to, 0, m); return a })
  const visibleStudents = cohortStudents.filter((s) => !sq.trim() || `${s.name} ${s.rollNo}`.toLowerCase().includes(sq.trim().toLowerCase()))
  const groupConflict = conflicts.some((x) => x.kind === 'group')
  const aiLabel = catalog.sessionAiModes.find((x) => x.v === settings.ai)?.t ?? ''
  const isDraft = mode === 'create' || initial?.status === 'Draft'

  const Conflicts = () => conflicts.length ? (
    <div role="alert" className="flex gap-3 rounded-xl border border-warn/30 bg-warnsoft px-4 py-3 text-[13px]">
      <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" />
      <div className="min-w-0"><div className="font-semibold text-warn">Scheduling conflict{conflicts.length > 1 ? 's' : ''}</div>
        <ul className="mt-1 space-y-1 text-ink2">{conflicts.map((x, i) => <li key={i}>{x.kind === 'group' ? `${c.group} already has` : `${f.teacher.split(' (')[0]} is already teaching`} <Link href={`/sessions/${x.with.code}`} className="font-medium underline-offset-2 hover:underline">{x.with.title}</Link> <span className="num font-mono text-[12px]">{x.with.startTime}–{x.with.endTime}</span> that day.</li>)}</ul>
        <p className="mt-1.5 text-[12px] text-muted">You can still schedule, but overlapping sessions compete for the same people.</p></div>
    </div>) : null
  const sectionHead = (t: string, d?: string) => <div className="mb-4"><h2 className="text-[15px] font-semibold tracking-[-0.01em]">{t}</h2>{d && <p className="mt-0.5 text-[12.5px] text-muted">{d}</p>}</div>

  return (
    <Page className="pb-16">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button onClick={() => (dirty ? setDlg('leave') : nav(initial ? `/sessions/${initial.id}` : '/sessions'))} aria-label="Back" className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-hover hover:text-ink"><ArrowLeft size={15} /></button>
        <div><div className="eyebrow">{mode === 'edit' ? `Editing ${initial?.id}` : 'Teaching · Schedule'}</div><h1 className="mt-1 text-[22px] font-semibold leading-tight tracking-[-0.025em]">{mode === 'edit' ? 'Edit lab session' : 'Create lab session'}</h1></div>
      </div>

      <ol aria-label="Progress" className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-4">
        {STEPS.map((s, i) => {
          const done = i < step, cur = i === step
          return (
            <li key={s.t}><button onClick={() => goto(i)} aria-current={cur ? 'step' : undefined} className={cn('flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors', cur ? 'border-brand bg-brandsoft/60' : 'border-line bg-surface hover:bg-hover')}>
              <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold', done ? 'bg-ok text-white' : cur ? 'bg-brand text-white' : 'bg-sunken text-muted')}>{done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
              <span className="min-w-0"><span className={cn('block truncate text-[13px] font-medium', cur ? 'text-ink' : 'text-ink2')}>{s.t}</span><span className="block truncate text-[11.5px] text-muted">{s.d}</span></span></button></li>)
        })}
      </ol>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <Card key={step} className="rise">
            {step === 0 && (
              <div className="space-y-5">
                {sectionHead('Session details', 'Name the lab and choose when it runs.')}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field className="sm:col-span-2" label="Session title" htmlFor="s-title" required error={show('title')}><input id="s-title" autoFocus value={f.title} onChange={(e) => setField('title', e.target.value)} aria-invalid={!!show('title')} placeholder="e.g. Lab 10 · Sorting Algorithms" className={inputCls(!!show('title'))} maxLength={100} /></Field>
                  <Field label="Subject" htmlFor="s-subject"><Select id="s-subject" value={f.subject} onChange={(v) => setField('subject', v as never)} options={catalog.subjects} /></Field>
                  <Field label="Teacher or lab assistant" htmlFor="s-teacher"><Select id="s-teacher" value={f.teacher} onChange={(v) => setField('teacher', v as never)} options={catalog.teachers} /></Field>
                  <Field label="Date" htmlFor="s-date" required error={show('date')}><input id="s-date" type="date" min={today} value={f.date} onChange={(e) => setField('date', e.target.value)} aria-invalid={!!show('date')} className={inputCls(!!show('date'))} /></Field>
                  <div className="hidden sm:block" />
                  <Field label="Start time" htmlFor="s-start" required error={show('startTime')}><input id="s-start" type="time" value={f.startTime} onChange={(e) => setField('startTime', e.target.value)} aria-invalid={!!show('startTime')} className={inputCls(!!show('startTime'))} /></Field>
                  <Field label="End time" htmlFor="s-end" required error={show('endTime')}><input id="s-end" type="time" value={f.endTime} onChange={(e) => setField('endTime', e.target.value)} aria-invalid={!!show('endTime')} className={inputCls(!!show('endTime'))} /></Field>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-sunken px-4 py-3"><span className="flex size-8 items-center justify-center rounded-lg bg-surface text-brandink ring-1 ring-line"><Clock size={15} /></span><div><div className="text-[12px] text-muted">Calculated duration</div><div className="num text-[16px] font-semibold tracking-[-0.01em]" aria-live="polite">{dur ? fmtDuration(dur) : '—'}{dur > 0 && <span className="ml-2 text-[12px] font-normal text-muted">{f.startTime} to {f.endTime}</span>}</div></div></div>
                <Conflicts />
              </div>)}

            {step === 1 && (
              <div className="space-y-5">
                {sectionHead('Select participants', 'Choose the cohort. Everyone in the group is selected automatically; deselect anyone who should sit out.')}
                <div className="grid gap-4 sm:grid-cols-4">
                  <Field label="Academic year" htmlFor="c-year"><Select id="c-year" value={c.academicYear} onChange={(v) => setCohort({ academicYear: v as never })} options={catalog.academicYears} /></Field>
                  <Field label="Branch" htmlFor="c-branch"><Select id="c-branch" value={c.branch} onChange={(v) => setCohort({ branch: v as never })} options={catalog.branches} /></Field>
                  <Field label="Semester" htmlFor="c-sem"><Select id="c-sem" value={c.semester} onChange={(v) => setCohort({ semester: v as never })} options={catalog.semesters} /></Field>
                  <Field label="Group" htmlFor="c-group"><Select id="c-group" value={c.group} onChange={(v) => setCohort({ group: v as never })} options={catalog.groups} /></Field>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sunken px-4 py-3">
                  <div className="flex items-center gap-3"><span className="flex size-8 items-center justify-center rounded-lg bg-surface text-brandink ring-1 ring-line"><Users size={15} /></span><div><div className="text-[12px] text-muted">Participants</div><div className="num text-[16px] font-semibold" aria-live="polite">{chosen.length}<span className="text-[13px] font-normal text-muted"> of {cohortStudents.length} selected</span></div></div></div>
                  <div className="flex gap-2"><Button size="sm" onClick={() => setExcluded([])} disabled={!excluded.length}>Select all</Button><Button size="sm" onClick={() => setExcluded(cohortStudents.map((s) => s.id))} disabled={!chosen.length}>Deselect all</Button></div>
                </div>
                {show('participants') && <p role="alert" className="flex items-center gap-1.5 text-[12.5px] text-err"><AlertCircle size={13} />{errs.participants}</p>}
                {cohortStudents.length === 0 ? <EmptyState icon={<Users size={18} />} title="No students in this cohort" text="Try another branch, semester or group. Rosters are managed under Students." /> : (
                  <div className="rounded-xl border border-line">
                    <label className="relative flex items-center border-b border-line"><Search size={14} className="absolute left-3.5 text-faint" /><input value={sq} onChange={(e) => setSq(e.target.value)} placeholder="Search students" aria-label="Search students" className="h-10 w-full rounded-t-xl bg-transparent pl-9 pr-3 text-[13px] placeholder:text-faint focus:outline-none" /></label>
                    <ul className="grid max-h-[340px] overflow-y-auto sm:grid-cols-2">
                      {visibleStudents.map((s, i) => { const on = !excluded.includes(s.id); return (
                        <li key={s.id} className="border-b border-line last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0"><button type="button" onClick={() => { setServerErr({}); setExcluded((e) => (on ? [...e, s.id] : e.filter((x) => x !== s.id))) }} role="checkbox" aria-checked={on} className="flex w-full items-center gap-3 px-3.5 py-2 text-left transition-colors hover:bg-hover/60">
                          <Checkbox checked={on} onChange={() => {}} label={s.name} /><Avatar name={s.name} color={COLORS[i % COLORS.length]} size={24} /><span className="min-w-0 flex-1 truncate text-[13px]">{s.name}</span><span className="num font-mono text-[11px] text-faint">{s.rollNo}</span></button></li>) })}
                      {visibleStudents.length === 0 && <li className="col-span-2 px-4 py-8 text-center text-[13px] text-muted">No students match “{sq}”.</li>}
                    </ul>
                  </div>)}
                <Conflicts />
              </div>)}

            {step === 2 && (
              <div className="space-y-4">
                {sectionHead('Assign problems', 'Pick from the library, set marks for each, and drag to reorder. Students see problems in this order.')}
                {show('problems') && <p role="alert" className="flex items-center gap-1.5 rounded-lg bg-errsoft px-3 py-2 text-[12.5px] text-err"><AlertCircle size={13} />{errs.problems}</p>}
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap gap-2">
                      <label className="relative flex min-w-[160px] flex-1 items-center"><Search size={14} className="absolute left-3 text-faint" /><input value={pq} onChange={(e) => setPq(e.target.value)} placeholder="Search problems" aria-label="Search problems" className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-2 text-[13px] placeholder:text-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" /></label>
                      <Select value={topic} onChange={setTopic} options={['All topics', ...catalog.topics]} className="w-[150px] [&_select]:h-8" />
                      <Select value={diff} onChange={setDiff} options={['All', 'Easy', 'Medium', 'Hard']} className="w-[100px] [&_select]:h-8" />
                    </div>
                    <label className="mb-2 flex cursor-pointer items-center gap-2 text-[12px] text-muted"><Checkbox checked={onlySubject} onChange={() => setOnlySubject(!onlySubject)} label="Only this subject" />Only {f.subject}</label>
                    <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1" aria-label="Problem library">
                      {library.map((p) => { const on = picked.some((x) => x.id === p.id); return (
                        <li key={p.id} className={cn('rounded-xl border transition-colors', on ? 'border-brand bg-brandsoft/40' : 'border-line hover:border-line2')}>
                          <div className="flex items-center gap-2.5 p-2.5">
                            <Checkbox checked={on} onChange={() => toggleProblem(p)} label={`Select ${p.title}`} />
                            <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-medium">{p.title}</div><div className="flex items-center gap-1.5 text-[11.5px] text-muted"><span className="font-mono text-[10.5px] text-faint">{p.id}</span><span>{p.topic}</span><span className="text-faint">·</span><span className="num">{p.marks} marks</span></div></div>
                            <Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge>
                            <button type="button" aria-expanded={open === p.id} aria-label={`Preview ${p.title}`} onClick={() => setOpen(open === p.id ? null : p.id)} className="rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink"><Eye size={14} /></button>
                          </div>
                          {open === p.id && <div className="space-y-2 border-t border-line px-3 py-3"><Markdown text={p.statement || 'No description yet.'} className="!text-[12.5px]" /><div className="flex flex-wrap gap-3 text-[11.5px] text-muted"><span><b className="num text-ink2">{p.tests}</b> test cases</span><span>Acceptance <b className="num text-ink2">{p.acceptance ?? '–'}{p.acceptance !== null && '%'}</b></span><span>Avg time <b className="num text-ink2">{p.solveMin ?? '–'}{p.solveMin !== null && 'm'}</b></span></div></div>}
                        </li>) })}
                      {library.length === 0 && <li><EmptyState icon={<Search size={18} />} title="No problems found" text={onlySubject ? 'Try clearing filters or uncheck “Only this subject”.' : 'Try clearing filters.'} /></li>}
                    </ul>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-2 flex items-center justify-between text-[13px]"><b className="font-semibold">Selected ({picked.length})</b><span className="num text-muted">{totalMarks} marks total</span></div>
                    {picked.length === 0 ? <div className="rounded-xl border border-dashed border-line2 px-6 py-12 text-center"><ListChecks className="mx-auto mb-2 text-faint" size={22} /><p className="text-[13px] font-medium">No problems selected</p><p className="mt-1 text-[12.5px] text-muted">Select problems from the library to build the session.</p></div> : (
                      <ol className="space-y-1.5" aria-label="Selected problems, drag to reorder">
                        {picked.map((x, i) => { const p = info(x.id); const err = show(`marks-${x.id}`); return (
                          <li key={x.id} draggable onDragStart={(e) => { setDrag({ from: i, over: i }); e.dataTransfer.effectAllowed = 'move' }} onDragOver={(e) => { e.preventDefault(); if (drag && drag.over !== i) setDrag({ ...drag, over: i }) }} onDrop={(e) => { e.preventDefault(); if (drag) move(drag.from, i); setDrag(null) }} onDragEnd={() => setDrag(null)}
                            className={cn('flex items-center gap-2 rounded-xl border bg-surface p-2 transition-all', drag?.from === i && 'opacity-40', drag && drag.over === i && drag.from !== i ? 'border-brand ring-2 ring-brand/20' : 'border-line')}>
                            <span className="cursor-grab text-faint active:cursor-grabbing" aria-hidden><GripVertical size={15} /></span>
                            <span className="num w-5 text-center font-mono text-[12px] text-muted">{i + 1}</span>
                            <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{p?.title ?? x.id}</span>{p && <span className="text-[11px] text-muted">{p.topic} · {p.difficulty}</span>}{err && <span role="alert" className="block text-[11px] text-err">{err}</span>}</span>
                            <NumberField className="w-[78px]" value={x.marks} min={1} max={100} suffix="m" error={!!err} onChange={(n) => { setServerErr({}); setPicked((a) => a.map((y) => (y.id === x.id ? { ...y, marks: n } : y))) }} />
                            <div className="flex"><button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded p-1 text-muted hover:bg-hover disabled:opacity-30"><ArrowUp size={13} /></button><button type="button" aria-label="Move down" disabled={i === picked.length - 1} onClick={() => move(i, i + 1)} className="rounded p-1 text-muted hover:bg-hover disabled:opacity-30"><ArrowDown size={13} /></button><button type="button" aria-label={`Remove ${p?.title ?? x.id}`} onClick={() => setPicked((a) => a.filter((y) => y.id !== x.id))} className="rounded p-1 text-muted hover:bg-errsoft hover:text-err"><X size={13} /></button></div>
                          </li>) })}
                      </ol>)}
                  </div>
                </div>
              </div>)}

            {step === 3 && (
              <div className="space-y-6">
                {sectionHead('Review & configure', 'Check the summary, then set submission rules, AI policy and what students can see.')}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-line p-4"><div className="eyebrow mb-2">Session</div><div className="text-[14px] font-semibold">{f.title || 'Untitled session'}</div><dl className="mt-3 space-y-1.5 text-[12.5px]">{[['Subject', f.subject], ['Teacher', f.teacher], ['When', f.date ? `${fmtDay(f.date, { weekday: 'short', month: 'short', day: 'numeric' })}, ${f.startTime}–${f.endTime}` : '—'], ['Duration', dur ? fmtDuration(dur) : '—']].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl></div>
                  <div className="rounded-xl border border-line p-4"><div className="eyebrow mb-2">Participants</div><div className="flex items-center justify-between"><span className="text-[14px] font-semibold">{c.branch} · {c.semester} · {c.group}</span><Badge tone="brand">{chosen.length} students</Badge></div>
                    <div className="mt-3 flex -space-x-1.5">{chosen.slice(0, 9).map((s, i) => <span key={s.id} title={s.name} className="rounded-full ring-2 ring-surface"><Avatar name={s.name} color={COLORS[i % COLORS.length]} size={26} /></span>)}{chosen.length > 9 && <span className="num flex size-[26px] items-center justify-center rounded-full bg-sunken text-[10.5px] font-medium text-muted ring-2 ring-surface">+{chosen.length - 9}</span>}</div>
                    <p className="mt-2 text-[12px] text-muted">{c.academicYear}{excluded.length > 0 && ` · ${excluded.length} excluded`}</p></div>
                </div>
                <div className="rounded-xl border border-line"><div className="flex items-center justify-between border-b border-line px-4 py-2.5"><span className="eyebrow">Problems ({picked.length})</span><span className="num text-[13px] font-semibold">{totalMarks} marks</span></div>
                  <ol className="divide-y divide-line">{picked.map((x, i) => { const p = info(x.id); return <li key={x.id} className="flex items-center gap-3 px-4 py-2 text-[13px]"><span className="num w-4 font-mono text-[12px] text-muted">{i + 1}</span><span className="min-w-0 flex-1 truncate">{p?.title ?? x.id}</span>{p && <Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge>}<span className="num w-14 text-right font-medium">{x.marks} m</span></li> })}</ol></div>
                <Conflicts />

                <div><h3 className="mb-3 flex items-center gap-2 text-[13.5px] font-semibold"><ShieldCheck size={15} className="text-muted" />Submission rules</h3>
                  <div className="divide-y divide-line rounded-xl border border-line">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4"><div><div className="text-[13px] font-medium">Late submissions</div><p className="mt-0.5 text-[12px] text-muted">Applies after the end time.</p></div><Select value={catalog.lateRules.find((x) => x.v === settings.lateRule)?.t ?? ''} onChange={(t) => setSettings({ ...settings, lateRule: catalog.lateRules.find((x) => x.t === t)?.v ?? 'grace10' })} options={catalog.lateRules.map((x) => x.t)} className="w-[260px]" /></div>
                    <div className="flex items-center justify-between gap-4 p-4"><div><div className="text-[13px] font-medium">Auto-submit when time ends</div><p className="mt-0.5 text-[12px] text-muted">Submits each student’s latest code so nothing is lost.</p></div><Toggle on={settings.autoSubmit} onChange={(autoSubmit) => setSettings({ ...settings, autoSubmit })} label="Auto-submit" /></div>
                    <div className="flex items-center justify-between gap-4 p-4"><div><div className="text-[13px] font-medium">Lock to allowed languages</div><p className="mt-0.5 text-[12px] text-muted">Use each problem’s language configuration.</p></div><Toggle on={settings.lockLanguages} onChange={(lockLanguages) => setSettings({ ...settings, lockLanguages })} label="Lock languages" /></div>
                  </div></div>

                <div><h3 className="mb-3 flex items-center gap-2 text-[13.5px] font-semibold"><Brain size={15} className="text-ai" />AI assistance policy</h3>
                  <div role="radiogroup" aria-label="AI assistance policy" className="grid gap-2 sm:grid-cols-2">{catalog.sessionAiModes.map((m) => { const on = settings.ai === m.v; return (
                    <button key={m.v} type="button" role="radio" aria-checked={on} onClick={() => setSettings({ ...settings, ai: m.v })} className={cn('flex items-center gap-2.5 rounded-xl border p-3 text-left text-[13px] font-medium transition-all', on ? 'border-ai bg-aisoft shadow-[0_0_0_1px_var(--ai)]' : 'border-line hover:border-line2 hover:bg-hover')}><span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full border', on ? 'border-ai bg-ai' : 'border-line2')}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>{m.t}</button>) })}</div>
                  {settings.ai === 'limited' && <div className="mt-3 flex items-center gap-3 rounded-lg bg-sunken px-4 py-3"><Field label="Requests per student" htmlFor="ai-limit"><NumberField id="ai-limit" className="w-32" value={settings.aiLimit} min={1} max={20} suffix="req" onChange={(n) => setSettings({ ...settings, aiLimit: n })} /></Field></div>}
                  <p className="mt-3 rounded-lg border border-ai/25 bg-aisoft/50 px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">LabCode records in-platform AI requests (type, time, count) for your review. It can’t detect AI used elsewhere or judge authorship, and never penalizes students automatically.</p></div>

                <div><h3 className="mb-3 flex items-center gap-2 text-[13.5px] font-semibold"><Eye size={15} className="text-muted" />Student visibility</h3>
                  <div className="divide-y divide-line rounded-xl border border-line">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4"><div><div className="text-[13px] font-medium">Results and scores</div><p className="mt-0.5 text-[12px] text-muted">When students see test outcomes and marks.</p></div><Select value={catalog.resultVisibility.find((x) => x.v === settings.results)?.t ?? ''} onChange={(t) => setSettings({ ...settings, results: catalog.resultVisibility.find((x) => x.t === t)?.v ?? 'immediate' })} options={catalog.resultVisibility.map((x) => x.t)} className="w-[260px]" /></div>
                    <div className="flex items-center justify-between gap-4 p-4"><div><div className="text-[13px] font-medium">Show classmates’ ranks</div><p className="mt-0.5 text-[12px] text-muted">Peers appear anonymized. Individual AI records are never shown.</p></div><Toggle on={settings.showLeaderboard} onChange={(showLeaderboard) => setSettings({ ...settings, showLeaderboard })} label="Show ranks" /></div>
                  </div></div>
              </div>)}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <Button disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
              {step < 3 ? <Button v="primary" onClick={next}>Continue</Button> : (
                <div className="flex flex-wrap items-center gap-2">
                  {isDraft && <Button icon={<Save size={14} />} disabled={pending} onClick={() => submit('draft')}>Save draft</Button>}
                  {isDraft ? <Button icon={<CalendarClock size={14} />} disabled={pending} onClick={() => (groupConflict ? setDlg('schedule') : submit('schedule'))}>Schedule session</Button> : <Button icon={<Save size={14} />} disabled={pending} onClick={() => (groupConflict ? setDlg('schedule') : submit('save'))}>Save changes</Button>}
                  <Button v="primary" icon={<Play size={14} />} disabled={pending} onClick={() => setDlg('start')}>Start now</Button>
                </div>)}
            </div>
          </Card>
        </div>

        <aside aria-label="Session summary" className="lg:sticky lg:top-4">
          <Card>
            <div className="mb-3 flex items-center justify-between"><h2 className="text-[14px] font-semibold tracking-[-0.01em]">Summary</h2><Badge tone={mode === 'edit' ? 'brand' : 'warn'}>{mode === 'edit' ? initial?.status : 'Draft'}</Badge></div>
            <p className={cn('mb-3 text-[14px] font-semibold leading-snug', !f.title && 'text-faint')}>{f.title || 'Untitled session'}</p>
            <dl className="space-y-2.5 text-[13px]">
              {[['Subject', f.subject.replace(' Lab', '')], ['Teacher', f.teacher.split(' (')[0]], ['Date', f.date ? fmtDay(f.date, { weekday: 'short', month: 'short', day: 'numeric' }) : '—'], ['Time', f.startTime && f.endTime ? `${f.startTime}–${f.endTime}` : '—'], ['Duration', dur ? fmtDuration(dur) : '—'], ['Cohort', `${c.branch} · ${c.semester.replace('Semester ', 'Sem ')} · ${c.group}`], ['Participants', String(chosen.length)], ['Problems', String(picked.length)], ['Total marks', String(totalMarks)]].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="num truncate text-right font-medium">{v}</dd></div>)}
              {step === 3 && <div className="flex items-center justify-between gap-3"><dt className="text-muted">AI policy</dt><dd><Badge tone="ai">{aiLabel.replace('Use each problem’s policy', 'Per problem')}</Badge></dd></div>}
            </dl>
            {conflicts.length > 0 && <p className="mt-4 flex items-start gap-2 rounded-lg bg-warnsoft px-3 py-2 text-[12px] text-warn"><TriangleAlert size={13} className="mt-0.5 shrink-0" />{conflicts.length} scheduling conflict{conflicts.length > 1 ? 's' : ''}</p>}
            <div className="mt-4 space-y-1.5 border-t border-line pt-4">{STEPS.map((s, i) => { const bad = tried[i] && stepErrs(i).length > 0; return <button key={s.t} onClick={() => goto(i)} className="flex w-full items-center gap-2 text-left text-[12.5px] text-muted hover:text-ink"><span className={cn('flex size-4 items-center justify-center rounded-full text-[9px] font-semibold', bad ? 'bg-errsoft text-err' : i < step ? 'bg-oksoft text-ok' : i === step ? 'bg-brandsoft text-brandink' : 'bg-sunken text-faint')}>{bad ? '!' : i < step ? <Check size={9} strokeWidth={3} /> : i + 1}</span>{s.t}</button> })}</div>
          </Card>
        </aside>
      </div>

      <Modal open={dlg === 'start'} onClose={() => setDlg(null)} title="Start this session now?" description="It goes live immediately and students can join."
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Not yet</Button><Button v="primary" icon={<Play size={14} />} disabled={pending} onClick={() => submit('start')}>Start session</Button></>}>
        <p>The date and start time become <b className="text-ink">today, right now</b>, and the session runs for {dur ? fmtDuration(dur) : 'the scheduled duration'}.</p>
        {conflicts.length > 0 && <p className="mt-3 rounded-lg bg-warnsoft px-3 py-2 text-[12.5px] text-warn">This overlaps another session in your schedule.</p>}
      </Modal>
      <Modal open={dlg === 'schedule'} onClose={() => setDlg(null)} title="Schedule despite a conflict?" description="Another session for the same group overlaps this time."
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Review times</Button><Button v="primary" disabled={pending} onClick={() => submit(isDraft ? 'schedule' : 'save')}>Schedule anyway</Button></>}>
        <ul className="space-y-1.5">{conflicts.filter((x) => x.kind === 'group').map((x, i) => <li key={i} className="rounded-lg bg-warnsoft px-3 py-2 text-[12.5px] text-ink2">{c.group}: <b>{x.with.title}</b> <span className="num font-mono">{x.with.startTime}–{x.with.endTime}</span></li>)}</ul>
      </Modal>
      <Modal open={dlg === 'leave'} onClose={() => setDlg(null)} title="Leave without saving?" description="Your changes to this session haven’t been saved."
        footer={<><Button onClick={() => setDlg(null)} data-autofocus>Keep editing</Button><Button v="primary" className="!bg-err" onClick={() => nav(initial ? `/sessions/${initial.id}` : '/sessions')}>Discard changes</Button></>} />
    </Page>
  )
}
void ChevronDown; void Plus
