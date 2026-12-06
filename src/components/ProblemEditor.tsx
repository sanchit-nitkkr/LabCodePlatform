'use client'
import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import type { CourseCatalog } from '@/services/courses/types'
import { AlertCircle, ArrowLeft, Bold, Brain, Check, CheckCircle2, Code2, Cpu, Download, Eye, EyeOff, FileUp, Info, Italic, List, Pencil, Plus, Save, Send, ShieldCheck, Sigma, SquareCode, Trash2, Upload, X, XCircle, Gauge, Sparkles, TriangleAlert, ListChecks, FileCode2 } from 'lucide-react'
import { blankProblem, uid } from '@/lib/problem-types'
import { type Diff } from '@/services/shared/types'
import { type Problem, type ProblemChoice, type ProblemTestCase } from '@/services/assignments/types'
import { validateProblem } from '@/lib/problem-validation'
import { saveProblem } from '@/services/assignments/actions'
import { useApp } from '@/lib/store'
import { Badge, Button, Card, EmptyState, Page, Tip, cn, diffTone } from '@/components/ui'
import { Checkbox, Field, Modal, NumberField, Select, Textarea, Toggle, inputCls } from '@/components/forms'
import { ProblemPreview, WorkspacePreview, aiLabel } from '@/components/ProblemPreview'

/* ───────────────────────── validation ───────────────────────── */
const SECTIONS = [
  { id: 'basics', n: 1, t: 'Basic details', d: 'Identify and classify the problem.' },
  { id: 'statement', n: 2, t: 'Problem statement', d: 'What students read. Markdown and $math$ supported.' },
  { id: 'examples', n: 3, t: 'Examples', d: 'Worked samples shown beside the statement.' },
  { id: 'tests', n: 4, t: 'Test cases', d: 'Public cases guide students; hidden cases decide the verdict.' },
  { id: 'evaluation', n: 5, t: 'Evaluation settings', d: 'Measured limits and expected complexity are separate things.' },
  { id: 'ai', n: 6, t: 'AI assistance', d: 'What the in-platform assistant may do on this problem.' },
] as const
type SecId = (typeof SECTIONS)[number]['id']
const secOf = (k: string): SecId => (['title', 'marks', 'topic'].includes(k) ? 'basics' : ['statement', 'inputFormat', 'outputFormat'].includes(k) ? 'statement' : k.startsWith('ex') ? 'examples' : k.startsWith('t') && !k.startsWith('timeMs') ? 'tests' : k === 'aiLimit' ? 'ai' : 'evaluation')
/* ───────────────────────── markdown editor ───────────────────────── */
function MdEditor({ id, value, onChange, rows = 6, error, placeholder }: { id: string; value: string; onChange: (v: string) => void; rows?: number; error?: boolean; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const wrap = (b: string, a = b, ph = 'text') => { const el = ref.current!; const s = el.selectionStart, en = el.selectionEnd; const sel = value.slice(s, en) || ph; onChange(value.slice(0, s) + b + sel + a + value.slice(en)); requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + b.length, s + b.length + sel.length) }) }
  const line = (p: string) => { const el = ref.current!; const s = value.lastIndexOf('\n', el.selectionStart - 1) + 1; onChange(value.slice(0, s) + p + value.slice(s)); requestAnimationFrame(() => el.focus()) }
  const tools: [string, React.ReactNode, () => void][] = [['Bold (Ctrl+B)', <Bold size={14} />, () => wrap('**')], ['Italic (Ctrl+I)', <Italic size={14} />, () => wrap('*')], ['Inline code', <Code2 size={14} />, () => wrap('`', '`', 'code')], ['Code block', <SquareCode size={14} />, () => wrap('\n```\n', '\n```\n', 'code')], ['Bullet list', <List size={14} />, () => line('- ')], ['Math  $…$', <Sigma size={14} />, () => wrap('$', '$', 'O(n \\log n)')]]
  return (
    <div className={cn('rounded-lg border bg-surface transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15', error ? 'border-err focus-within:border-err focus-within:ring-err/15' : 'border-line hover:border-line2')}>
      <div className="flex items-center gap-0.5 border-b border-line px-1.5 py-1" role="toolbar" aria-label="Formatting">{tools.map(([l, i, f]) => <Tip key={l} text={l}><button type="button" aria-label={l} onClick={f} className="rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink">{i}</button></Tip>)}<span className="ml-auto pr-2 font-mono text-[10.5px] text-faint">Markdown</span></div>
      <textarea ref={ref} id={id} value={value} rows={rows} placeholder={placeholder} aria-invalid={error} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); wrap('**') } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') { e.preventDefault(); wrap('*') } }} className="block w-full resize-y rounded-b-lg bg-transparent px-3 py-2.5 text-[13px] leading-relaxed placeholder:text-faint focus:outline-none" />
    </div>
  )
}

/* ───────────────────────── tag input ───────────────────────── */
function Tags({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState('')
  const add = () => { const x = t.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (x && !value.includes(x) && value.length < 6) onChange([...value, x]); setT('') }
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 hover:border-line2">
      {value.map((x) => <span key={x} className="inline-flex items-center gap-1 rounded-md bg-brandsoft py-0.5 pl-2 pr-1 font-mono text-[11.5px] text-brandink">{x}<button type="button" aria-label={`Remove tag ${x}`} onClick={() => onChange(value.filter((y) => y !== x))} className="rounded p-0.5 hover:bg-brand/15"><X size={11} /></button></span>)}
      <input id="tags" value={t} onChange={(e) => setT(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } else if (e.key === 'Backspace' && !t && value.length) onChange(value.slice(0, -1)) }} disabled={value.length >= 6} placeholder={value.length >= 6 ? 'Maximum 6 tags' : value.length ? '' : 'Type a tag and press Enter'} className="h-6 min-w-[120px] flex-1 bg-transparent px-1 text-[13px] placeholder:text-faint focus:outline-none" />
    </div>
  )
}

/* ───────────────────────── section frame ───────────────────────── */
function Section({ s, state, children, right }: { s: (typeof SECTIONS)[number]; state: 'idle' | 'done' | 'error'; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Card id={'sec-' + s.id} className="scroll-mt-[140px]" pad="p-0" aria-labelledby={'h-' + s.id}>
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <span className={cn('mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold', state === 'done' ? 'bg-oksoft text-ok' : state === 'error' ? 'bg-errsoft text-err' : 'bg-sunken text-muted')}>{state === 'done' ? <Check size={12} strokeWidth={3} /> : state === 'error' ? '!' : s.n}</span>
        <div className="min-w-0 flex-1"><h2 id={'h-' + s.id} className="text-[15px] font-semibold tracking-[-0.01em]">{s.t}</h2><p className="mt-0.5 text-[12.5px] text-muted">{s.d}</p></div>{right}
      </div>
      <div className="p-5">{children}</div>
    </Card>
  )
}

/* ───────────────────────── bulk upload ───────────────────────── */
function parseCsv(text: string): ProblemTestCase[] {
  const rows: string[][] = []; let cur: string[] = [], f = '', q = false
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++ } else if (c === '"') q = false; else f += c } else if (c === '"') q = true; else if (c === ',') { cur.push(f); f = '' } else if (c === '\n') { cur.push(f); rows.push(cur); cur = []; f = '' } else if (c !== '\r') f += c }
  if (f || cur.length) { cur.push(f); rows.push(cur) }
  return rows.filter((r) => r.length >= 2 && !/^input$/i.test(r[0].trim())).map((r) => ({ id: uid(), input: r[0].replace(/\\n/g, '\n'), output: r[1].replace(/\\n/g, '\n'), hidden: !/^public$/i.test((r[2] ?? 'hidden').trim()), weight: Math.max(1, Number(r[3]) || 1) }))
}
function BulkModal({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (t: ProblemTestCase[]) => void }) {
  const [file, setFile] = useState<{ name: string; tests: ProblemTestCase[] } | null>(null); const [err, setErr] = useState('')
  useEffect(() => { if (open) { setFile(null); setErr('') } }, [open])
  const pick = async (f?: File) => {
    if (!f) return; setErr('')
    try {
      let tests: ProblemTestCase[] = []
      if (/\.csv$/i.test(f.name)) tests = parseCsv(await f.text())
      else if (/\.json$/i.test(f.name)) tests = (JSON.parse(await f.text()) as any[]).map((x) => ({ id: uid(), input: String(x.input ?? ''), output: String(x.output ?? ''), hidden: x.hidden !== false, weight: Math.max(1, Number(x.weight) || 1) }))
      else if (/\.zip$/i.test(f.name)) tests = sampleTests(f.size || 5)
      else { setErr('Unsupported file. Use .csv, .json or .zip.'); setFile(null); return }
      if (!tests.length) { setErr('No test cases found. Expected columns: input, output, visibility, weight.'); setFile(null); return }
      setFile({ name: f.name, tests })
    } catch { setErr('We couldn’t read that file. Check the format and try again.'); setFile(null) }
  }
  const template = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['input,output,visibility,weight\n"5\\n1 3 5 7 9\\n7",3,public,1\n"3\\n2 4 6\\n5",-1,hidden,2\n'], { type: 'text/csv' })); a.download = 'testcases-template.csv'; a.click() }
  return (
    <Modal open={open} onClose={onClose} width={560} title="Bulk upload test cases" description="Upload a CSV or JSON file. ZIP archives are simulated in this prototype."
      footer={<><Button onClick={onClose}>Cancel</Button><Button v="primary" disabled={!file} onClick={() => file && onImport(file.tests)}>{file ? `Add ${file.tests.length} test cases` : 'Add test cases'}</Button></>}>
      <label className={cn('flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors hover:border-brand hover:bg-brandsoft/40', err ? 'border-err' : 'border-line2')}>
        <FileUp size={22} className="mb-2 text-brandink" /><span className="text-[13px] font-medium text-ink">{file ? file.name : 'Choose a file or drop it here'}</span><span className="mt-1 text-[12px] text-muted">{file ? `${file.tests.length} test cases detected` : 'CSV columns: input, output, visibility, weight'}</span>
        <input type="file" className="sr-only" accept=".csv,.json,.zip" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {err && <p role="alert" className="mt-2 flex items-center gap-1.5 text-[12px] text-err"><AlertCircle size={12} />{err}</p>}
      {file && <div className="mt-3 max-h-40 overflow-y-auto rounded-lg border border-line"><table className="w-full text-[12px]"><tbody>{file.tests.slice(0, 8).map((t, i) => <tr key={t.id} className="border-b border-line last:border-0"><td className="num w-8 px-2 py-1.5 text-faint">{i + 1}</td><td className="max-w-[160px] truncate px-2 py-1.5 font-mono">{t.input.split('\n')[0]}</td><td className="max-w-[100px] truncate px-2 py-1.5 font-mono text-muted">{t.output.split('\n')[0]}</td><td className="px-2 py-1.5"><Badge>{t.hidden ? 'Hidden' : 'Public'}</Badge></td></tr>)}</tbody></table></div>}
      <button onClick={template} className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-brandink hover:underline"><Download size={12} />Download CSV template</button>
    </Modal>
  )
}

/* ───────────────────────── page ───────────────────────── */
const DRAFT_KEY = 'lc-problem-draft'
const sampleTests = (seed: number): ProblemTestCase[] => Array.from({ length: 6 }, (_, i) => { const a = Array.from({ length: 5 }, (_, k) => (k + 1) * 3 + ((seed + i) % 4)); const t = i % 3 === 2 ? 100 : a[(i + seed) % a.length]; return { id: uid(), input: `${a.length}\n${a.join(' ')}\n${t}`, output: String(a.indexOf(t)), hidden: true, weight: 1 + (i % 3) } })

export function ProblemEditor({ initial, others, catalog }: { initial: Problem | null; others: ProblemChoice[]; catalog: CourseCatalog }) {
  const { nav, replace, refresh, toast } = useApp()
  const existing = initial ?? undefined
  const id = initial?.id
  const [pending, start] = useTransition()
  const [serverErr, setServerErr] = useState<Record<string, string>>({})
  const [d, setD] = useState<Problem>(() => (initial ? JSON.parse(JSON.stringify(initial)) : blankProblem(catalog)))
  const [baseline, setBaseline] = useState(() => JSON.stringify(d))
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [editing, setEditing] = useState<string[]>([])
  const [vres, setVres] = useState<{ map: Record<string, { s: 'ok' | 'warn' | 'err'; m: string }>; sum: string } | null>(null)
  const [bulk, setBulk] = useState(false); const [publish, setPublish] = useState(false); const [leave, setLeave] = useState(false); const [full, setFull] = useState(false)
  const [active, setActive] = useState<SecId>('basics')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [restore, setRestore] = useState<string | null>(null)
  useEffect(() => { if (!id) setRestore(localStorage.getItem(DRAFT_KEY)) }, [id])
  const dirty = JSON.stringify(d) !== baseline
  const isNew = !d.id
  const errors = useMemo(() => ({ ...validateProblem(d, others), ...serverErr }) as Record<string, string>, [d, others, serverErr])
  const shown = (k: string) => ((submitted || touched[k]) ? errors[k] : undefined)
  const set = (p: Partial<Problem>) => setD((x) => ({ ...x, ...p }))
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }))
  const setTests = (f: (t: ProblemTestCase[]) => ProblemTestCase[]) => { setVres(null); setD((x) => ({ ...x, tests: f(x.tests) })) }
  const sectionErrs = (s: SecId) => Object.keys(errors).filter((k) => secOf(k) === s)
  const state = (s: SecId): 'idle' | 'done' | 'error' => (submitted && sectionErrs(s).length ? 'error' : !sectionErrs(s).length && (s === 'evaluation' || s === 'ai' || (s === 'basics' && d.title) || (s === 'statement' && d.statement) || (s === 'examples' && d.examples.length) || (s === 'tests' && d.tests.length)) ? 'done' : 'idle')
  const go = (s: SecId) => document.getElementById('sec-' + s)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  useEffect(() => { if (isNew && dirty) { const t = setTimeout(() => { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); setSavedAt(new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })) }, 700); return () => clearTimeout(t) } }, [d, isNew, dirty])
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => { e.preventDefault() }; addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h) }, [dirty])
  useEffect(() => {
    const main = document.getElementById('main'); if (!main) return
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id.replace('sec-', '') as SecId)), { root: main, rootMargin: '-140px 0px -65% 0px' })
    SECTIONS.forEach((s) => { const el = document.getElementById('sec-' + s.id); if (el) io.observe(el) }); return () => io.disconnect()
  }, [])


  const afterSave = (code: string, status: Problem['status']) => { const next = { ...d, id: code, status }; setD(next); setBaseline(JSON.stringify(next)); localStorage.removeItem(DRAFT_KEY); setSavedAt(null) }
  const firstErrSection = (): SecId | undefined => SECTIONS.find((s) => sectionErrs(s.id).length)?.id
  const send = (intent: 'draft' | 'publish', after: (code: string) => void) => start(async () => {
    const r = await saveProblem(d, intent)
    if (r.ok) { setServerErr({}); after(r.code); return }
    const { _form, ...field } = r.errors
    setServerErr(field); setSubmitted(true)
    const s = SECTIONS.find((x) => Object.keys(field).some((k) => secOf(k) === x.id)); if (s) go(s.id)
    toast(_form ?? r.message ?? 'Fix the highlighted fields and try again', { kind: 'error' })
  })
  const saveDraft = () => {
    if (errors.title) { touch('title'); go('basics'); toast('Add a valid title before saving a draft', { kind: 'error' }); document.getElementById('title')?.focus(); return }
    send('draft', (code) => { afterSave(code, d.status === 'Published' ? 'Published' : d.status); if (!id) replace(`/problems/${code}/edit`); refresh(); toast(`Draft saved as ${code}`) })
  }
  const tryPublish = () => {
    setSubmitted(true)
    const n = Object.keys(errors).length
    if (n) { const s = firstErrSection(); if (s) go(s); toast(`Fix ${n} issue${n > 1 ? 's' : ''} before publishing`, { kind: 'error' }); return }
    setPublish(true)
  }
  const doPublish = () => { setPublish(false); send('publish', (code) => { afterSave(code, 'Published'); toast(`“${d.title}” ${existing?.status === 'Published' ? 'updated' : 'published'}`, { action: { label: 'View in library', to: '/problems' } }); nav('/problems') }) }
  const back = () => (dirty ? setLeave(true) : nav('/problems'))

  /* test-case helpers */
  const totalW = d.tests.reduce((a, t) => a + (t.weight > 0 ? t.weight : 0), 0)
  const pubN = d.tests.filter((t) => !t.hidden).length
  const validateTests = () => {
    const map: Record<string, { s: 'ok' | 'warn' | 'err'; m: string }> = {}; const seen = new Map<string, number>()
    d.tests.forEach((t, i) => {
      const key = t.input.trim()
      if (!t.input.trim()) map[t.id] = { s: 'err', m: 'Input is empty' }
      else if (!t.output.trim()) map[t.id] = { s: 'err', m: 'Expected output is empty' }
      else if (!(t.weight > 0)) map[t.id] = { s: 'err', m: 'Weight must be above 0' }
      else if (seen.has(key)) map[t.id] = { s: 'warn', m: `Same input as case #${seen.get(key)! + 1}` }
      else if (/\s+$/.test(t.output.replace(/\n$/, ''))) map[t.id] = { s: 'warn', m: 'Output has trailing whitespace' }
      else map[t.id] = { s: 'ok', m: d.reference.enabled && d.reference.code.trim() ? 'Matches reference solution (simulated)' : 'Format valid' }
      if (key) seen.set(key, seen.get(key) ?? i)
    })
    const v = Object.values(map); const ok = v.filter((x) => x.s === 'ok').length, w = v.filter((x) => x.s === 'warn').length, e = v.filter((x) => x.s === 'err').length
    setVres({ map, sum: `${ok} passed${w ? ` · ${w} warning${w > 1 ? 's' : ''}` : ''}${e ? ` · ${e} failed` : ''}` })
    toast(e ? `${e} test case${e > 1 ? 's' : ''} failed validation` : w ? 'Validated with warnings' : 'All test cases are valid', e ? { kind: 'error' } : undefined)
  }
  const addTest = () => { const t: ProblemTestCase = { id: uid(), input: '', output: '', hidden: pubN >= 2, weight: 1 }; setTests((x) => [...x, t]); setEditing((e) => [...e, t.id]) }
  const delTest = (t: ProblemTestCase) => { const idx = d.tests.indexOf(t); setTests((x) => x.filter((y) => y.id !== t.id)); toast(`Removed test case #${idx + 1}`, { action: { label: 'Undo', run: () => setTests((x) => { const a = [...x]; a.splice(Math.min(idx, a.length), 0, t); return a }) } }) }

  const tcRow = (t: ProblemTestCase, i: number) => {
    const open = editing.includes(t.id); const v = vres?.map[t.id]
    const ei = shown(`tc-${t.id}-input`), eo = shown(`tc-${t.id}-output`), ew = shown(`tc-${t.id}-weight`)
    const upd = (p: Partial<ProblemTestCase>) => setTests((x) => x.map((y) => (y.id === t.id ? { ...y, ...p } : y)))
    const prev = (s: string) => { const l = s.split('\n'); return <><span className="block max-w-[190px] truncate">{l[0] || <span className="text-faint">empty</span>}</span>{l.length > 1 && <span className="text-[10.5px] text-faint">+{l.length - 1} more line{l.length > 2 ? 's' : ''}</span>}</> }
    return (
      <Fragment key={t.id}>
        <tr className={cn('border-b border-line align-top transition-colors', open ? 'bg-sunken/60' : 'hover:bg-hover/50', (ei || eo || ew) && 'bg-errsoft/40')}>
          <td className="num whitespace-nowrap py-2.5 pl-4 pr-2 text-muted"><span className="inline-flex items-center gap-1.5">{String(i + 1).padStart(2, '0')}{v && <Tip text={v.m}>{v.s === 'ok' ? <CheckCircle2 size={13} className="text-ok" /> : v.s === 'warn' ? <TriangleAlert size={13} className="text-warn" /> : <XCircle size={13} className="text-err" />}</Tip>}</span></td>
          <td className="px-2 py-2.5 font-mono text-[12px] text-ink2">{prev(t.input)}{ei && <span className="mt-0.5 block font-sans text-[11px] text-err">{ei}</span>}</td>
          <td className="px-2 py-2.5 font-mono text-[12px] text-ink2">{prev(t.output)}{eo && <span className="mt-0.5 block font-sans text-[11px] text-err">{eo}</span>}</td>
          <td className="px-2 py-2"><button type="button" onClick={() => upd({ hidden: !t.hidden })} aria-pressed={t.hidden} aria-label={`Case ${i + 1} is ${t.hidden ? 'hidden' : 'public'}. Toggle visibility`} className={cn('inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-medium transition-colors', t.hidden ? 'bg-sunken text-muted hover:text-ink' : 'bg-brandsoft text-brandink')}>{t.hidden ? <EyeOff size={11} /> : <Eye size={11} />}{t.hidden ? 'Hidden' : 'Public'}</button></td>
          <td className="px-2 py-1.5"><NumberField className="w-[68px]" value={t.weight} min={1} onChange={(n) => upd({ weight: n })} error={!!ew} /><span className="num mt-0.5 block text-[10.5px] text-faint">{t.weight > 0 && totalW ? ((t.weight / totalW) * (d.marks || 0)).toFixed(1) : '0.0'} marks</span></td>
          <td className="py-2 pl-1 pr-3"><div className="flex justify-end gap-0.5"><Tip text={open ? 'Done' : 'Edit'}><button type="button" aria-label={`${open ? 'Finish editing' : 'Edit'} test case ${i + 1}`} onClick={() => setEditing((e) => (open ? e.filter((x) => x !== t.id) : [...e, t.id]))} className={cn('rounded-md p-1.5 hover:bg-hover', open ? 'text-brandink' : 'text-muted hover:text-ink')}>{open ? <Check size={14} /> : <Pencil size={14} />}</button></Tip><Tip text="Delete"><button type="button" aria-label={`Delete test case ${i + 1}`} onClick={() => delTest(t)} className="rounded-md p-1.5 text-muted hover:bg-errsoft hover:text-err"><Trash2 size={14} /></button></Tip></div></td>
        </tr>
        {open && <tr className="border-b border-line bg-sunken/60"><td /><td colSpan={5} className="pb-4 pr-4 pt-1"><div className="grid gap-3 sm:grid-cols-2"><Field label="Input" htmlFor={`ti-${t.id}`} error={ei}><Textarea id={`ti-${t.id}`} mono rows={4} value={t.input} error={!!ei} onChange={(e) => upd({ input: e.target.value })} autoFocus={!t.input} placeholder={'5\n1 3 5 7 9\n7'} /></Field><Field label="Expected output" htmlFor={`to-${t.id}`} error={eo}><Textarea id={`to-${t.id}`} mono rows={4} value={t.output} error={!!eo} onChange={(e) => upd({ output: e.target.value })} placeholder="3" /></Field></div></td></tr>}
      </Fragment>
    )
  }

  const errList = SECTIONS.filter((s) => sectionErrs(s.id).length).map((s) => ({ s, msg: errors[sectionErrs(s.id)[0]], n: sectionErrs(s.id).length }))
  const published = existing?.status === 'Published'

  return (
    <Page className="pb-16 pt-0">
      {/* sticky action bar */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-line bg-bg/95 px-4 pb-0 pt-4 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap items-center gap-3 pb-3">
          <button onClick={back} aria-label="Back to library" className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-hover hover:text-ink"><ArrowLeft size={15} /></button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><h1 className="truncate text-[18px] font-semibold tracking-[-0.02em]">{isNew ? 'Create problem' : d.title || 'Untitled problem'}</h1>{!isNew && <span className="font-mono text-[11.5px] text-faint">{d.id}</span>}<Badge tone={d.status === 'Published' ? 'ok' : 'warn'}>{d.status === 'Published' ? 'Published' : 'Draft'}</Badge></div>
            <p className="mt-0.5 text-[12px] text-muted" aria-live="polite">{dirty ? (isNew ? (savedAt ? `Autosaved locally at ${savedAt}` : 'Unsaved changes') : 'Unsaved changes') : isNew ? 'Not saved yet' : 'All changes saved'}</p>
          </div>
          <div className="flex items-center gap-2">
            {!published && <Button icon={<Save size={14} />} onClick={saveDraft} disabled={pending}>Save draft</Button>}
            <Button icon={<Eye size={14} />} onClick={() => setFull(true)}>Preview</Button>
            {published ? <Button v="primary" icon={<Save size={14} />} onClick={tryPublish} disabled={pending}>Save changes</Button> : <Button v="primary" icon={<Send size={14} />} onClick={tryPublish} disabled={pending}>Publish problem</Button>}
          </div>
        </div>
        <nav aria-label="Form sections" className="-mb-px flex gap-1 overflow-x-auto">
          {SECTIONS.map((s) => { const st = state(s.id); return (
            <button key={s.id} onClick={() => go(s.id)} aria-current={active === s.id ? 'true' : undefined} className={cn('relative flex shrink-0 items-center gap-1.5 px-3 pb-2.5 pt-1 text-[12.5px] font-medium transition-colors', active === s.id ? 'text-ink' : 'text-muted hover:text-ink')}>
              <span className={cn('flex size-4 items-center justify-center rounded font-mono text-[10px]', st === 'done' ? 'bg-oksoft text-ok' : st === 'error' ? 'bg-errsoft text-err' : 'bg-sunken text-faint')}>{st === 'done' ? <Check size={10} strokeWidth={3} /> : st === 'error' ? '!' : s.n}</span>{s.t}
              {active === s.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" />}</button>) })}
        </nav>
      </div>

      <div className="mt-6 space-y-4">
        {restore && <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-brandline bg-brandsoft px-4 py-3 text-[13px]"><Info size={15} className="text-brandink" /><span className="flex-1 text-ink2">You have an unsaved draft from a previous session.</span><Button size="sm" onClick={() => { try { setD(JSON.parse(restore)); toast('Draft restored') } catch { toast('Couldn’t restore that draft', { kind: 'error' }) } setRestore(null) }}>Restore</Button><Button size="sm" v="ghost" onClick={() => { localStorage.removeItem(DRAFT_KEY); setRestore(null) }}>Discard</Button></div>}
        {submitted && errList.length > 0 && (
          <div role="alert" className="rounded-xl border border-err/30 bg-errsoft px-4 py-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-err"><AlertCircle size={15} />{Object.keys(errors).length} issue{Object.keys(errors).length > 1 ? 's' : ''} to fix before publishing</div>
            <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">{errList.map((e) => <li key={e.s.id}><button onClick={() => go(e.s.id)} className="text-left text-[12.5px] text-ink2 hover:underline"><span className="font-medium">{e.s.t}:</span> {e.msg}{e.n > 1 && <span className="text-muted"> (+{e.n - 1} more)</span>}</button></li>)}</ul>
          </div>)}
      </div>

      <div className="mt-5 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-5">
          {/* 1 */}
          <Section s={SECTIONS[0]} state={state('basics')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field className="sm:col-span-2" label="Problem title" htmlFor="title" required error={shown('title')} hint="Shown to students and used in reports.">
                <input id="title" value={d.title} onChange={(e) => set({ title: e.target.value })} onBlur={() => touch('title')} aria-invalid={!!shown('title')} placeholder="e.g. Binary Search" className={inputCls(!!shown('title'))} maxLength={90} />
              </Field>
              <Field label="Subject" htmlFor="subject"><Select id="subject" value={d.subject} onChange={(v) => set({ subject: v })} options={catalog.subjects} /></Field>
              <Field label="Topic" htmlFor="topic"><Select id="topic" value={d.topic} onChange={(v) => set({ topic: v })} options={catalog.topics} /></Field>
              <Field label="Difficulty" right={<span className="text-[11.5px] text-faint">Used for filtering and student badges</span>}>
                <div role="radiogroup" aria-label="Difficulty" className="grid grid-cols-3 gap-1.5">{(['Easy', 'Medium', 'Hard'] as Diff[]).map((x) => <button key={x} type="button" role="radio" aria-checked={d.difficulty === x} onClick={() => set({ difficulty: x })} className={cn('flex h-9 items-center justify-center gap-2 rounded-lg border text-[13px] font-medium transition-colors', d.difficulty === x ? 'border-brand bg-brandsoft text-ink' : 'border-line text-muted hover:bg-hover hover:text-ink')}><span className="size-2 rounded-full" style={{ background: { Easy: 'var(--ok)', Medium: 'var(--warn)', Hard: 'var(--err)' }[x] }} />{x}</button>)}</div>
              </Field>
              <Field label="Maximum marks" htmlFor="marks" required error={shown('marks')} hint="Test-case weights are scaled to this total."><NumberField id="marks" value={d.marks} min={1} max={100} suffix="marks" error={!!shown('marks')} onChange={(n) => { touch('marks'); set({ marks: n }) }} /></Field>
              <Field className="sm:col-span-2" label="Tags" htmlFor="tags" hint="Up to 6. Press Enter or comma to add."><Tags value={d.tags} onChange={(tags) => set({ tags })} /></Field>
            </div>
          </Section>

          {/* 2 */}
          <Section s={SECTIONS[1]} state={state('statement')}>
            <div className="space-y-4">
              <Field label="Description" htmlFor="statement" required error={shown('statement')}><MdEditor id="statement" value={d.statement} onChange={(v) => set({ statement: v })} rows={7} error={!!shown('statement')} placeholder={'Given a sorted array of `n` integers and a target `x`, return the index of `x`…\n\nYour solution must run in $O(\\log n)$ time.'} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Input format" htmlFor="inputFormat" required error={shown('inputFormat')}><Textarea id="inputFormat" rows={3} value={d.inputFormat} error={!!shown('inputFormat')} onChange={(e) => set({ inputFormat: e.target.value })} placeholder="First line: `n`. Second line: `n` integers." /></Field>
                <Field label="Output format" htmlFor="outputFormat" required error={shown('outputFormat')}><Textarea id="outputFormat" rows={3} value={d.outputFormat} error={!!shown('outputFormat')} onChange={(e) => set({ outputFormat: e.target.value })} placeholder="A single integer: the index, or `-1`." /></Field>
              </div>
              <Field label="Constraints" htmlFor="constraints" hint="One per line. Math is rendered, e.g. 1 \le n \le 10^5."><Textarea id="constraints" mono rows={3} value={d.constraints} onChange={(e) => set({ constraints: e.target.value })} placeholder={'1 \\le n \\le 10^5\n-10^9 \\le a_i \\le 10^9'} /></Field>
            </div>
          </Section>

          {/* 3 */}
          <Section s={SECTIONS[2]} state={state('examples')} right={<Button size="sm" icon={<Plus size={13} />} onClick={() => set({ examples: [...d.examples, { id: uid(), input: '', output: '', explanation: '' }] })}>Add example</Button>}>
            {shown('examples') && <p role="alert" className="mb-3 flex items-center gap-1.5 text-[12px] text-err"><AlertCircle size={12} />{errors.examples}</p>}
            {d.examples.length === 0 ? <EmptyState icon={<ListChecks size={18} />} title="No examples yet" text="Examples help students understand the input and output format." action={<Button onClick={() => set({ examples: [{ id: uid(), input: '', output: '', explanation: '' }] })} icon={<Plus size={14} />}>Add example</Button>} /> : (
              <div className="space-y-3">{d.examples.map((x, i) => {
                const u = (p: Partial<typeof x>) => set({ examples: d.examples.map((y) => (y.id === x.id ? { ...y, ...p } : y)) })
                const ei = shown(`ex-${x.id}-input`), eo = shown(`ex-${x.id}-output`)
                return (
                  <div key={x.id} className="rounded-xl border border-line p-4">
                    <div className="mb-3 flex items-center justify-between"><span className="text-[13px] font-semibold">Example {i + 1}</span><button type="button" aria-label={`Remove example ${i + 1}`} onClick={() => { const rm = x, at = i; set({ examples: d.examples.filter((y) => y.id !== x.id) }); toast(`Removed example ${at + 1}`, { action: { label: 'Undo', run: () => setD((s) => { const a = [...s.examples]; a.splice(Math.min(at, a.length), 0, rm); return { ...s, examples: a } }) } }) }} className="rounded-md p-1.5 text-muted hover:bg-errsoft hover:text-err"><Trash2 size={14} /></button></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Input" htmlFor={`ei-${x.id}`} error={ei}><Textarea id={`ei-${x.id}`} mono rows={3} value={x.input} error={!!ei} onChange={(e) => u({ input: e.target.value })} /></Field>
                      <Field label="Expected output" htmlFor={`eo-${x.id}`} error={eo}><Textarea id={`eo-${x.id}`} mono rows={3} value={x.output} error={!!eo} onChange={(e) => u({ output: e.target.value })} /></Field>
                      <Field className="sm:col-span-2" label="Explanation" htmlFor={`ee-${x.id}`} right={<span className="text-[11.5px] text-faint">Optional</span>}><input id={`ee-${x.id}`} value={x.explanation} onChange={(e) => u({ explanation: e.target.value })} placeholder="Why does this input produce this output?" className={inputCls()} /></Field>
                    </div>
                  </div>) })}
                {d.tests.some((t) => !t.hidden) && <p className="text-[12px] text-muted">Tip: copy a public test case into an example from the table below.</p>}
              </div>)}
          </Section>

          {/* 4 */}
          <Section s={SECTIONS[3]} state={state('tests')}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted"><span><b className="num font-semibold text-ink">{d.tests.length}</b> cases</span><span><b className="num font-semibold text-ink">{pubN}</b> public</span><span><b className="num font-semibold text-ink">{d.tests.length - pubN}</b> hidden</span><span>total weight <b className="num font-semibold text-ink">{totalW}</b></span></div>
              <div className="flex flex-wrap gap-2"><Button size="sm" icon={<Plus size={13} />} onClick={addTest}>Add test case</Button><Button size="sm" icon={<Upload size={13} />} onClick={() => setBulk(true)}>Bulk upload</Button><Button size="sm" icon={<ShieldCheck size={13} />} onClick={validateTests} disabled={!d.tests.length}>Validate test cases</Button></div>
            </div>
            {shown('tests') && <p role="alert" className="mb-3 flex items-center gap-1.5 rounded-lg bg-errsoft px-3 py-2 text-[12.5px] text-err"><AlertCircle size={13} />{errors.tests}</p>}
            {vres && <p role="status" className={cn('mb-3 flex items-center gap-2 rounded-lg px-3 py-2 text-[12.5px]', vres.sum.includes('failed') ? 'bg-errsoft text-err' : vres.sum.includes('warning') ? 'bg-warnsoft text-warn' : 'bg-oksoft text-ok')}>{vres.sum.includes('failed') ? <XCircle size={14} /> : vres.sum.includes('warning') ? <TriangleAlert size={14} /> : <CheckCircle2 size={14} />}<span className="font-medium">Validation: {vres.sum}</span><span className="text-[11.5px] opacity-80">{d.reference.enabled && d.reference.code.trim() ? '· checked against reference (simulated)' : '· format checks only. Add a reference solution to verify outputs'}</span></p>}
            {d.tests.length === 0 ? <EmptyState icon={<ListChecks size={18} />} title="No test cases yet" text="Add at least three cases, including some hidden ones, so the judge can decide verdicts." action={<div className="flex gap-2"><Button v="primary" icon={<Plus size={14} />} onClick={addTest}>Add test case</Button><Button icon={<Upload size={14} />} onClick={() => setBulk(true)}>Bulk upload</Button></div>} /> : (
              <div className="-mx-5 overflow-x-auto border-y border-line">
                <div className="max-h-[480px] overflow-y-auto">
                  <table className="w-full min-w-[620px] text-[13px]"><thead className="sticky top-0 z-10"><tr className="bg-sunken text-left">{['#', 'Input', 'Expected output', 'Visibility', 'Weight', ''].map((h, i) => <th key={i} scope="col" className={cn('eyebrow border-b border-line px-2 py-2 font-medium', i === 0 && 'pl-4', i === 5 && 'pr-3')}>{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead><tbody>{d.tests.map(tcRow)}</tbody></table>
                </div>
              </div>)}
            {d.tests.some((t) => !t.hidden) && <div className="mt-3 flex items-center gap-2 text-[12px] text-muted"><span>Add a public case as an example:</span>{d.tests.filter((t) => !t.hidden).slice(0, 3).map((t, i) => <button key={t.id} type="button" onClick={() => { set({ examples: [...d.examples.filter((x) => x.input.trim() || x.output.trim()), { id: uid(), input: t.input, output: t.output, explanation: '' }] }); toast('Added as an example') }} className="rounded-md border border-line px-2 py-0.5 font-medium text-ink2 hover:bg-hover">Case {d.tests.indexOf(t) + 1}</button>)}</div>}
          </Section>

          {/* 5 */}
          <Section s={SECTIONS[4]} state={state('evaluation')}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-line2 p-4">
                <div className="mb-3 flex items-center gap-2"><Gauge size={15} className="text-ink2" /><h3 className="text-[13.5px] font-semibold">Execution limits</h3><Badge className="ml-auto" mono>enforced</Badge></div>
                <p className="mb-3 text-[12px] leading-relaxed text-muted">Measured by the judge on every run. Exceeding a limit returns <b className="font-medium text-ink2">Time Limit Exceeded</b> or <b className="font-medium text-ink2">Memory Limit Exceeded</b>.</p>
                <div className="grid grid-cols-2 gap-3"><Field label="Time limit" htmlFor="timeMs" error={shown('timeMs')}><NumberField id="timeMs" value={d.timeMs} suffix="ms" step={100} error={!!shown('timeMs')} onChange={(n) => { touch('timeMs'); set({ timeMs: n }) }} /></Field><Field label="Memory limit" htmlFor="memMb" error={shown('memMb')}><NumberField id="memMb" value={d.memMb} suffix="MB" step={16} error={!!shown('memMb')} onChange={(n) => { touch('memMb'); set({ memMb: n }) }} /></Field></div>
              </div>
              <div className="rounded-xl border border-dashed border-brandline bg-brandsoft/30 p-4">
                <div className="mb-3 flex items-center gap-2"><Cpu size={15} className="text-brandink" /><h3 className="text-[13.5px] font-semibold">Expected complexity</h3><Badge className="ml-auto" tone="brand" mono>advisory</Badge></div>
                <p className="mb-3 text-[12px] leading-relaxed text-muted">The maximum growth rate you expect. Estimated from runtime scaling and shown to students as feedback. It <b className="font-medium text-ink2">never changes a verdict or marks</b>.</p>
                <div className="grid grid-cols-2 gap-3"><Field label="Time (max)" htmlFor="tcx"><Select id="tcx" value={d.timeComplexity} onChange={(v) => set({ timeComplexity: v })} options={catalog.timeComplexities} /></Field><Field label="Auxiliary space (max)" htmlFor="scx"><Select id="scx" value={d.spaceComplexity} onChange={(v) => set({ spaceComplexity: v })} options={catalog.spaceComplexities} /></Field></div>
              </div>
            </div>
            <div className="mt-5 space-y-5">
              <Field label="Allowed languages" error={shown('languages')}><div role="group" aria-label="Allowed languages" className="flex flex-wrap gap-2">{catalog.languages.map((l) => { const on = d.languages.includes(l); return <button key={l} type="button" role="checkbox" aria-checked={on} onClick={() => { touch('languages'); set({ languages: on ? d.languages.filter((x) => x !== l) : [...d.languages, l] }) }} className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors', on ? 'border-brand bg-brandsoft text-brandink' : 'border-line text-muted hover:bg-hover hover:text-ink')}>{on && <Check size={13} strokeWidth={2.5} />}{l}</button> })}</div></Field>
              <div className="divide-y divide-line rounded-xl border border-line">
                <div className="flex items-center justify-between gap-4 p-4"><div><div className="text-[13px] font-medium">Partial scoring</div><p className="mt-0.5 text-[12px] text-muted">Award the weights of every passed test case. When off, marks are all-or-nothing.</p></div><Toggle on={d.partial} onChange={(partial) => set({ partial })} label="Partial scoring" /></div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-4"><div><div className="flex items-center gap-2 text-[13px] font-medium">Code quality evaluation<Badge tone="warn">estimated</Badge></div><p className="mt-0.5 text-[12px] text-muted">Automated static analysis. Treated as feedback, not proof of quality.</p></div><Toggle on={d.quality.enabled} onChange={(enabled) => set({ quality: { ...d.quality, enabled } })} label="Code quality evaluation" /></div>
                  {d.quality.enabled && <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div role="group" aria-label="Quality criteria" className="space-y-2">{catalog.problemQualityCriteria.map((c) => { const on = d.quality.criteria.includes(c); return <label key={c} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink2"><Checkbox checked={on} onChange={() => set({ quality: { ...d.quality, criteria: on ? d.quality.criteria.filter((x) => x !== c) : [...d.quality.criteria, c] } })} label={c} />{c}</label> })}</div>
                    <div><div className="mb-1.5 text-[12.5px] font-medium">Counts toward marks</div><div role="radiogroup" aria-label="Quality weight" className="inline-flex rounded-lg bg-sunken p-0.5">{[0, 10, 20].map((w) => <button key={w} type="button" role="radio" aria-checked={d.quality.weightPct === w} onClick={() => set({ quality: { ...d.quality, weightPct: w } })} className={cn('num rounded-md px-3 py-1 text-[12px] font-medium transition-all', d.quality.weightPct === w ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--line)]' : 'text-muted hover:text-ink')}>{w === 0 ? 'Feedback only' : w + '%'}</button>)}</div><p className="mt-1.5 text-[12px] text-muted">{d.quality.weightPct ? `${d.quality.weightPct}% of marks come from the quality estimate.` : 'Students see suggestions; marks are unaffected.'}</p></div>
                  </div>}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-4"><div><div className="text-[13px] font-medium">Reference solution <span className="font-normal text-faint">· optional</span></div><p className="mt-0.5 text-[12px] text-muted">Used to verify test cases. Never shown to students.</p></div><Toggle on={d.reference.enabled} onChange={(enabled) => set({ reference: { ...d.reference, enabled } })} label="Reference solution" /></div>
                  {d.reference.enabled && <div className="mt-3 space-y-2"><div className="flex items-center gap-2"><Select value={d.reference.lang} onChange={(lang) => set({ reference: { ...d.reference, lang } })} options={catalog.languages} className="w-36" /></div><Textarea mono rows={8} aria-label="Reference solution code" value={d.reference.code} error={!!shown('reference')} onChange={(e) => set({ reference: { ...d.reference, code: e.target.value } })} placeholder="// Paste your reference solution" />{shown('reference') && <p role="alert" className="flex items-center gap-1.5 text-[12px] text-err"><AlertCircle size={12} />{errors.reference}</p>}</div>}
                </div>
              </div>
            </div>
          </Section>

          {/* 6 */}
          <Section s={SECTIONS[5]} state={state('ai')}>
            <div role="radiogroup" aria-label="AI assistance policy" className="grid gap-2.5 sm:grid-cols-2">
              {catalog.problemAiModes.map((m) => { const on = d.ai === m.v; return (
                <button key={m.v} type="button" role="radio" aria-checked={on} onClick={() => set({ ai: m.v })} className={cn('relative rounded-xl border p-3.5 text-left transition-all', on ? 'border-ai bg-aisoft shadow-[0_0_0_1px_var(--ai)]' : 'border-line hover:border-line2 hover:bg-hover')}>
                  <span className="flex items-center gap-2 text-[13px] font-semibold"><span className={cn('flex size-4 items-center justify-center rounded-full border', on ? 'border-ai bg-ai' : 'border-line2')}>{on && <span className="size-1.5 rounded-full bg-white" />}</span>{m.t}</span>
                  <span className="mt-1 block pl-6 text-[12px] leading-snug text-muted">{m.d}</span></button>) })}
            </div>
            {d.ai === 'limited' && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-sunken px-4 py-3"><Field label="Requests per student" htmlFor="aiLimit" error={shown('aiLimit')}><NumberField id="aiLimit" className="w-32" value={d.aiLimit} min={1} max={20} suffix="req" error={!!shown('aiLimit')} onChange={(n) => { touch('aiLimit'); set({ aiLimit: n }) }} /></Field><p className="max-w-sm text-[12px] text-muted">After the limit, the assistant politely declines and suggests tracing the failing case by hand.</p></div>}
            <div className="mt-4 grid gap-4 rounded-xl border border-ai/25 bg-aisoft/50 p-4 sm:grid-cols-2">
              <div><h4 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ai"><Brain size={14} />What LabCode records</h4><ul className="mt-2 space-y-1 text-[12px] leading-snug text-muted"><li>• Each in-platform AI request: type, time and problem</li><li>• Hints shown to the student and request counts</li><li>• Whether the problem was solved afterwards</li></ul></div>
              <div><h4 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink"><Info size={14} className="text-muted" />What it does not do</h4><ul className="mt-2 space-y-1 text-[12px] leading-snug text-muted"><li>• Detect AI tools used outside LabCode</li><li>• Judge authorship from the code itself</li><li>• Penalize students automatically. Flags are for human review</li></ul></div>
            </div>
          </Section>
        </div>

        {/* live preview */}
        <aside id="preview" className="xl:sticky xl:top-[140px]" aria-label="Student preview">
          <Card pad="p-0" className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line bg-sunken/60 px-4 py-2.5"><Eye size={14} className="text-brandink" /><span className="text-[13px] font-semibold">Student preview</span><Badge tone="ok" className="ml-1"><span className="live-dot size-1.5 rounded-full bg-ok" />Live</Badge><Button size="sm" v="ghost" className="ml-auto" onClick={() => setFull(true)}>Full screen</Button></div>
            <div className="max-h-[calc(100vh-210px)] overflow-y-auto p-5"><ProblemPreview p={d} aiModes={catalog.problemAiModes} /></div>
          </Card>
        </aside>
      </div>

      <BulkModal open={bulk} onClose={() => setBulk(false)} onImport={(t) => { setTests((x) => [...x, ...t]); setBulk(false); toast(`Added ${t.length} test cases`) }} />
      <Modal open={full} onClose={() => setFull(false)} bare width={1180} title="Student preview">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3"><Eye size={15} className="text-brandink" /><span className="text-[14px] font-semibold">Student preview</span><span className="text-[12px] text-muted">How this problem appears in the coding workspace</span><Button size="sm" className="ml-auto" onClick={() => setFull(false)} icon={<X size={13} />}>Close</Button></div>
        <WorkspacePreview p={d} aiModes={catalog.problemAiModes} />
      </Modal>
      <Modal open={publish} onClose={() => setPublish(false)} title={published ? 'Save changes?' : 'Publish this problem?'} description={published ? 'Updates apply to future submissions. Past grades are not recalculated.' : 'Published problems can be assigned to lab sessions.'}
        footer={<><Button onClick={() => setPublish(false)}>Not yet</Button><Button v="primary" data-autofocus icon={<Send size={14} />} onClick={doPublish}>{published ? 'Save changes' : 'Publish'}</Button></>}>
        <dl className="divide-y divide-line rounded-xl border border-line text-[13px]">{[['Title', d.title], ['Difficulty', `${d.difficulty} · ${d.marks} marks`], ['Test cases', `${d.tests.length} (${pubN} public, ${d.tests.length - pubN} hidden)`], ['Limits', `${d.timeMs} ms · ${d.memMb} MB`], ['Expected complexity', `${d.timeComplexity} time · ${d.spaceComplexity} space (advisory)`], ['AI assistance', aiLabel(d, catalog.problemAiModes)]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3.5 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}</dl>
      </Modal>
      <Modal open={leave} onClose={() => setLeave(false)} title="Leave without saving?" description="Your changes to this problem haven’t been saved."
        footer={<><Button onClick={() => setLeave(false)} data-autofocus>Keep editing</Button><Button onClick={() => { setLeave(false); nav('/problems') }}>Discard changes</Button><Button v="primary" onClick={() => { setLeave(false); const ok = !errors.title; saveDraft(); if (ok) nav('/problems') }}>Save draft</Button></>} />
    </Page>
  )
}
void Sparkles; void diffTone
