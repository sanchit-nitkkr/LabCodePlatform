'use client'
import { useState } from 'react'
import { Brain, Clock, Copy, Cpu, Info, Play, Send, Check, ChevronDown, ListChecks, MemoryStick } from 'lucide-react'
import type { CatalogOption } from '@/services/courses/types'
import type { AiMode } from '@/services/shared/types'
import { type Problem } from '@/services/assignments/types'
import { Badge, Button, cn, diffTone } from './ui'
import { Inline, Markdown } from './Markdown'

const Label = ({ children }: { children: React.ReactNode }) => <h4 className="eyebrow mb-2 !text-muted">{children}</h4>
const Ghost = ({ children }: { children: string }) => <p className="rounded-lg border border-dashed border-line px-3 py-2.5 text-[13px] italic text-faint">{children}</p>
function CopyBlock({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between"><span className="text-[11.5px] font-medium text-muted">{label}</span>
        <button aria-label={`Copy ${label}`} onClick={() => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1200) }} className="rounded p-1 text-faint hover:bg-hover hover:text-ink">{done ? <Check size={12} className="text-ok" /> : <Copy size={12} />}</button></div>
      <pre className="min-h-[34px] overflow-x-auto rounded-lg border border-line bg-sunken px-3 py-2 font-mono text-[12.5px] leading-relaxed text-ink">{text || ' '}</pre>
    </div>
  )
}
type AiModes = CatalogOption<AiMode>[]
export function aiLabel(p: Pick<Problem, 'ai' | 'aiLimit'>, modes: AiModes) { return p.ai === 'limited' ? `AI hints · ${p.aiLimit} requests` : modes.find((m) => m.v === p.ai)?.t ?? p.ai }

/** What students see in the coding workspace's problem panel. Placeholders appear while fields are empty. */
export function ProblemPreview({ p, className, aiModes }: { p: Problem; className?: string; aiModes: AiModes }) {
  const pub = p.tests.filter((t) => !t.hidden).length
  const exs = p.examples.filter((e) => e.input.trim() || e.output.trim())
  return (
    <article className={cn('space-y-5', className)} aria-label="Student view of problem">
      <header>
        <h2 className={cn('text-[21px] font-semibold leading-tight tracking-[-0.02em]', !p.title && 'text-faint')}>{p.title || 'Untitled problem'}</h2>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge>
          <Badge>{p.topic}</Badge>
          <span className="num text-[12px] text-muted">{Number.isFinite(p.marks) ? p.marks : 0} marks</span>
          {p.ai !== 'disabled' ? <Badge tone="ai"><Brain size={11} />{aiLabel(p, aiModes)}</Badge> : <Badge>No AI assistance</Badge>}
          {p.partial && <Badge tone="brand">Partial credit</Badge>}
        </div>
        {p.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="font-mono text-[11px] text-faint">#{t}</span>)}</div>}
      </header>
      <section>{p.statement.trim() ? <Markdown text={p.statement} /> : <Ghost>The problem description will appear here.</Ghost>}</section>
      {(p.inputFormat.trim() || p.outputFormat.trim()) ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <section><Label>Input format</Label>{p.inputFormat.trim() ? <Markdown text={p.inputFormat} className="!text-[13px]" /> : <Ghost>—</Ghost>}</section>
          <section><Label>Output format</Label>{p.outputFormat.trim() ? <Markdown text={p.outputFormat} className="!text-[13px]" /> : <Ghost>—</Ghost>}</section>
        </div>) : null}
      <section>
        <Label>Examples</Label>
        {exs.length ? <div className="space-y-3">{exs.map((e, i) => (
          <div key={e.id} className="rounded-xl border border-line p-3.5"><div className="mb-2.5 text-[12px] font-semibold text-ink">Example {i + 1}</div>
            <div className="grid gap-3 sm:grid-cols-2"><CopyBlock label="Input" text={e.input} /><CopyBlock label="Output" text={e.output} /></div>
            {e.explanation.trim() && <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted"><span className="font-medium text-ink2">Explanation: </span><Inline text={e.explanation} /></p>}</div>))}</div> : <Ghost>Examples will appear here.</Ghost>}
      </section>
      {p.constraints.trim() && <section><Label>Constraints</Label><ul className="space-y-1 rounded-lg bg-sunken px-4 py-3 text-[13px] text-ink2">{p.constraints.split('\n').filter(Boolean).map((l, i) => <li key={i} className="flex gap-2"><span className="text-faint">•</span><span><Inline text={l.includes('$') || l.includes('`') ? l : `$${l}$`} /></span></li>)}</ul></section>}
      <section className="rounded-xl border border-line">
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-3.5"><div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-medium text-muted"><Clock size={12} />Execution limits<Badge className="ml-auto" tone="neutral" mono>enforced</Badge></div>
            <div className="num flex gap-4 font-mono text-[12.5px] text-ink"><span className="flex items-center gap-1.5"><Cpu size={12} className="text-faint" />{Number.isFinite(p.timeMs) ? p.timeMs : '—'} ms</span><span className="flex items-center gap-1.5"><MemoryStick size={12} className="text-faint" />{Number.isFinite(p.memMb) ? p.memMb : '—'} MB</span></div></div>
          <div className="p-3.5"><div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-medium text-muted"><Info size={12} />Expected complexity<Badge className="ml-auto" tone="brand" mono>advisory</Badge></div>
            <div className="font-mono text-[12.5px] text-ink">time {p.timeComplexity} · space {p.spaceComplexity}</div></div>
        </div>
        <p className="border-t border-line px-3.5 py-2 text-[11.5px] text-faint">Limits fail a submission automatically. Complexity is estimated after you submit and never changes your verdict.</p>
      </section>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted"><span className="flex items-center gap-1.5"><ListChecks size={13} className="text-faint" /><span className="num">{pub}</span> public · <span className="num">{p.tests.length - pub}</span> hidden tests</span><span>Languages: {p.languages.length ? p.languages.join(', ') : '—'}</span></footer>
    </article>
  )
}

const STARTER: Record<string, string> = { Java: 'public class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}', Python: '# Write your solution here\ndef solve():\n    pass\n\nsolve()', 'C++': '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}', C: '#include <stdio.h>\n\nint main(void) {\n    /* Write your solution here */\n    return 0;\n}', JavaScript: '// Write your solution here\nconst lines = require("fs").readFileSync(0, "utf8").split("\\n");' }
/** Full-screen "student workspace" frame used by the Preview action. Static: nothing executes. */
export function WorkspacePreview({ p, aiModes }: { p: Problem; aiModes: AiModes }) {
  const [lang, setLang] = useState(p.languages[0] ?? 'Java')
  const [tab, setTab] = useState(0)
  const pub = p.tests.filter((t) => !t.hidden)
  const langs = p.languages.length ? p.languages : ['Java']
  return (
    <div className="grid h-[72vh] min-h-[480px] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="overflow-y-auto border-b border-line p-6 md:border-b-0 md:border-r"><ProblemPreview p={p} aiModes={aiModes} /></div>
      <div className="flex min-h-0 flex-col bg-sunken/40">
        <div className="flex h-11 items-center gap-2 border-b border-line bg-surface px-3">
          <div className="relative"><select aria-label="Language" value={langs.includes(lang) ? lang : langs[0]} onChange={(e) => setLang(e.target.value)} className="h-7 appearance-none rounded-md border border-line bg-surface pl-2.5 pr-7 text-[12px]">{langs.map((l) => <option key={l}>{l}</option>)}</select><ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-faint" /></div>
          <span className="ml-1 text-[11.5px] text-faint">Preview only. Nothing runs here.</span>
          <div className="ml-auto flex gap-2"><Button size="sm" icon={<Play size={12} />} disabled>Run</Button><Button size="sm" v="primary" icon={<Send size={12} />} disabled>Submit</Button></div>
        </div>
        <pre className="min-h-0 flex-1 overflow-auto bg-surface p-4 font-mono text-[12.5px] leading-[1.7] text-ink2">{(STARTER[langs.includes(lang) ? lang : langs[0]] ?? '').split('\n').map((l, i) => <div key={i} className="flex gap-4"><span className="num w-4 select-none text-right text-faint">{i + 1}</span><span>{l || ' '}</span></div>)}</pre>
        <div className="h-[34%] min-h-[130px] border-t border-line bg-surface">
          <div className="flex h-9 items-center gap-1 border-b border-line px-2">{pub.length ? pub.map((t, i) => <button key={t.id} onClick={() => setTab(i)} className={cn('rounded-md px-2.5 py-1 text-[12px] font-medium', tab === i ? 'bg-sunken text-ink' : 'text-muted hover:text-ink')}>Case {i + 1}</button>) : <span className="px-2 text-[12px] text-faint">No public test cases</span>}</div>
          {pub[tab] && <div className="grid gap-3 p-3 sm:grid-cols-2"><CopyBlock label="Input" text={pub[tab].input} /><CopyBlock label="Expected output" text={pub[tab].output} /></div>}
        </div>
      </div>
    </div>
  )
}
