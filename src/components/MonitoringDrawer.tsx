'use client'
import { useState, type ReactNode } from 'react'
import { Cpu, Info, Sparkles, StickyNote, Timer } from 'lucide-react'
import { AI_LIMIT, ago, aiEventsOf, attemptsOf, attemptsOfCell, minutesOn, stuStats, testLabel, type Attempt, type Sim, type SimProblem, type Stu } from '@/services/sessions/mock/live-sim'
import { CodeBlock } from './Code'
import { Drawer, Textarea } from './forms'
import { Badge, Button, cn, diffTone, ProgressBar, type Tone } from './ui'
import { ACT_STYLE, CELLS, activityOf, lastSeen, pLabel, statusTone } from './monitor-bits'

const attTone = (k: Attempt['kind']): Tone => (k === 'ok' ? 'ok' : 'err')
function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return <section className="border-b border-line px-5 py-4 last:border-b-0"><div className="mb-3 flex items-center justify-between gap-3"><h3 className="eyebrow">{title}</h3>{right}</div>{children}</section>
}
const Stat = ({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) => (
  <div className="rounded-lg border border-line bg-surface px-3 py-2"><div className="flex items-center gap-1 text-[11px] text-muted">{icon}{label}</div><div className="num mt-0.5 text-[15px] font-semibold tracking-[-0.01em]">{children}</div></div>
)

export function CellDrawer({ sim, problems, sid, pi, onPi, onClose, note, onNote }: {
  sim: Sim; problems: SimProblem[]; sid: string; pi: number; onPi: (pi: number) => void; onClose: () => void; note: string; onNote: (v: string) => void
}) {
  const s = sim.students.find((x) => x.id === sid)
  if (!s) return null
  return <DrawerBody key={sid} sim={sim} s={s} problems={problems} pi={pi} onPi={onPi} onClose={onClose} note={note} onNote={onNote} />
}

function DrawerBody({ sim, s, problems, pi, onPi, onClose, note, onNote }: { sim: Sim; s: Stu; problems: SimProblem[]; pi: number; onPi: (pi: number) => void; onClose: () => void; note: string; onNote: (v: string) => void }) {
  const p = problems[pi], c = s.cells[pi], t = sim.t
  const attempts = attemptsOf(s, pi, p, t)
  const [pick, setPick] = useState<{ pi: number; n: number } | null>(null)
  const cur = attempts.find((a) => pick?.pi === pi && a.n === pick.n) ?? attempts[attempts.length - 1]
  const ai = aiEventsOf(s, pi, t)
  const flags = sim.reviews.filter((r) => r.sid === s.id && r.pi === pi)
  const st = stuStats(s, problems, t)
  const act = ACT_STYLE[activityOf(s, t)]
  const mins = minutesOn(c, t)
  const best = attempts.length ? Math.max(...attempts.map((a) => a.passed)) : 0
  const last = attempts[attempts.length - 1]

  // Per-test outcome for the selected submission. Compile errors run nothing; a runtime error stops the run.
  const testState = (i: number): 'pass' | 'fail' | 'skip' => {
    if (!cur) return 'skip'
    if (cur.kind === 'ok') return 'pass'
    if (cur.kind === 'ce') return 'skip'
    if (cur.kind === 're') return i < cur.failed[0] ? 'pass' : i === cur.failed[0] ? 'fail' : 'skip'
    return cur.failed.includes(i) ? 'fail' : 'pass'
  }

  return (
    <Drawer open onClose={onClose} width={620}
      title={<span className="flex items-center gap-2"><span className={cn('size-2 shrink-0 rounded-full', act.dot)} />{s.name}</span>}
      subtitle={<span className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><span className="font-mono text-[11.5px]">{s.roll}</span><span aria-hidden>·</span><span>Group {s.group}</span><span aria-hidden>·</span><span>{act.label}, {lastSeen(s, t)}</span></span>}>
      <div className="border-b border-line bg-surface px-5 py-3">
        <div className="mb-2 flex items-center justify-between text-[12px] text-muted"><span>Overall · {st.solved} of {problems.length} solved</span><span className="num">{st.score} / {problems.reduce((a, x) => a + x.marks, 0)} marks</span></div>
        <div role="tablist" aria-label="Problems" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${problems.length}, minmax(0, 1fr))` }}>
          {problems.map((q, i) => { const cc = s.cells[i], m = CELLS[cc.st]; return (
            <button key={q.code} role="tab" aria-selected={i === pi} onClick={() => onPi(i)} title={q.title} className={cn('flex h-9 items-center justify-center gap-1.5 rounded-lg border text-[12px] font-semibold transition-all', m.cls, i === pi ? 'ring-2 ring-brand ring-offset-1 ring-offset-surface' : 'opacity-80 hover:opacity-100')}>
              {m.icon}{pLabel(i)}{cc.ai > 0 && <span className="size-1.5 rounded-full bg-ai" aria-label="AI help recorded" />}
            </button>) })}
        </div>
      </div>

      <Section title="Problem" right={<Badge tone={diffTone(p.difficulty)}>{p.difficulty}</Badge>}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><div className="text-[15px] font-semibold tracking-[-0.01em]">{pLabel(pi)} · {p.title}</div><div className="mt-0.5 text-[12.5px] text-muted">{p.topic} · {p.marks} marks · {p.tests} tests · <span className="font-mono text-[11.5px]">{p.code}</span></div></div>
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[12px] font-medium', CELLS[c.st].cls)}>{CELLS[c.st].icon}{CELLS[c.st].label}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Attempts">{attemptsOfCell(c)}</Stat>
          <Stat icon={<Timer size={11} />} label="Time spent">{c.st === 'N' ? '—' : `${Math.max(1, Math.round(mins))} min`}</Stat>
          <Stat icon={<Cpu size={11} />} label="Runtime">{last && last.kind !== 'ce' ? `${last.runtime} ms` : '—'}</Stat>
          <Stat label="Memory">{last && last.kind !== 'ce' ? `${last.mem} MB` : '—'}</Stat>
        </div>
        {c.st === 'A' && <div className="mt-3 flex items-center gap-2 text-[12.5px] text-muted"><span className="font-medium text-ok">{p.marks} marks awarded</span><span aria-hidden>·</span><span>All {p.tests} tests passed on attempt {attempts.length}</span></div>}
        {(c.st === 'T' || c.st === 'W') && attempts.length > 0 && <div className="mt-3"><div className="mb-1 flex justify-between text-[12px] text-muted"><span>Best result so far</span><span className="num">{best} / {p.tests} tests</span></div><ProgressBar value={(best / p.tests) * 100} tone="warn" /></div>}
      </Section>

      {c.st === 'N' ? (
        <Section title="Submissions"><p className="text-[13px] text-muted">{s.name.split(' ')[0]} hasn’t opened this problem yet.</p></Section>
      ) : (
        <>
          <Section title={`Submission history · ${attempts.length}`} right={<span className="text-[11.5px] text-faint">Select one to inspect</span>}>
            {attempts.length === 0 ? <p className="text-[13px] text-muted">Working in the editor. Nothing has been submitted yet.</p> : (
              <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                {attempts.slice().reverse().map((a) => (
                  <li key={a.n}><button onClick={() => setPick({ pi, n: a.n })} aria-pressed={cur?.n === a.n} className={cn('flex w-full items-center gap-3 px-3 py-2 text-left text-[12.5px] transition-colors hover:bg-hover', cur?.n === a.n && 'bg-brandsoft/60')}>
                    <span className="num w-5 shrink-0 text-faint">#{a.n}</span>
                    <Badge tone={attTone(a.kind)}>{a.status}</Badge>
                    <span className="num text-muted">{a.kind === 'ce' ? 'did not run' : `${a.passed}/${a.total} tests`}</span>
                    <span className="num ml-auto text-faint">{ago(a.agoSec)}</span>
                  </button></li>))}
              </ol>)}
          </Section>

          {cur && (
            <>
              <Section title={`Source · attempt #${cur.n}`} right={<span className="font-mono text-[10.5px] text-faint">Java · read-only</span>}>
                <CodeBlock code={cur.code} flag={cur.bugLine} className="max-h-[300px]" />
                {cur.error && <pre className="mt-2 overflow-auto rounded-lg border border-err/25 bg-errsoft px-3 py-2 font-mono text-[11.5px] leading-relaxed text-err">{cur.error}</pre>}
                {cur.bugLine >= 0 && <p className="mt-2 flex items-start gap-1.5 text-[12px] text-muted"><Info size={13} className="mt-0.5 shrink-0 text-faint" /><span><span className="font-medium text-ink2">Estimated.</span> {cur.note} This is a heuristic comparison with the reference solution, not a verdict.</span></p>}
              </Section>
              <Section title="Tests" right={<span className="num text-[12px] text-muted">{cur.kind === 'ce' ? 'Not run' : `${cur.passed} passed · ${cur.failed.length} failed`}</span>}>
                <div className="flex flex-wrap gap-1" aria-label="Test results">
                  {Array.from({ length: p.tests }, (_, i) => { const r = testState(i); return <span key={i} title={`${testLabel(p.code, i)}: ${r === 'skip' ? 'not run' : r}`} className={cn('num flex size-6 items-center justify-center rounded-md text-[10.5px] font-medium', r === 'pass' ? 'bg-oksoft text-ok' : r === 'fail' ? 'bg-errsoft text-err' : 'bg-sunken text-faint')}>{i + 1}</span> })}
                </div>
                {cur.failed.length > 0 && (
                  <ul className="mt-3 space-y-1">{cur.failed.map((i) => <li key={i} className="flex items-baseline gap-2 text-[12.5px]"><Badge tone="err" mono>Test {i + 1}</Badge><span className="text-ink2">{testLabel(p.code, i)}</span></li>)}</ul>)}
                {cur.kind === 'ok' && <p className="mt-3 text-[12.5px] text-muted">Every test passed, including hidden cases.</p>}
              </Section>
            </>
          )}
        </>
      )}

      <Section title="Recorded AI assistance" right={<span className="num text-[12px] text-muted">{c.ai} of {AI_LIMIT} requests used</span>}>
        {ai.length === 0 ? <p className="text-[13px] text-muted">No AI assistant requests recorded on this problem.</p> : (
          <ol className="space-y-2">{ai.map((e) => (
            <li key={e.n} className="rounded-lg border border-line bg-surface px-3 py-2">
              <div className="flex items-center gap-2 text-[12px]"><Sparkles size={12} className="text-ai" /><span className="font-medium text-ai">{e.type}</span><span className="num ml-auto text-faint">{ago(e.agoSec)}</span></div>
              <p className="mt-1 text-[12.5px] italic text-ink2">“{e.prompt}”</p>
            </li>))}</ol>)}
        <p className="mt-2.5 text-[11.5px] leading-relaxed text-faint">Only requests made through LabCode’s built-in assistant are recorded. Help from outside tools can’t be seen here.</p>
      </Section>

      {flags.length > 0 && (
        <Section title="Review flags">
          <ul className="space-y-2">{flags.map((r) => (
            <li key={r.id} className="rounded-lg border border-line bg-surface px-3 py-2"><div className="flex items-center gap-2"><Badge tone={r.kind === 'ai' ? 'ai' : 'warn'}>{r.kind === 'ai' ? 'Recorded AI use' : 'Activity pattern'}</Badge><Badge tone={statusTone(r.status)}>{r.status}</Badge></div><p className="mt-1.5 text-[12.5px] text-ink2">{r.reason}</p></li>))}</ul>
        </Section>)}

      <Section title="Teacher notes" right={<span className="flex items-center gap-1 text-[11.5px] text-faint"><StickyNote size={12} />Saved on this device</span>}>
        <label htmlFor="cell-note" className="sr-only">Notes about {s.name} on {p.title}</label>
        <Textarea id="cell-note" rows={3} value={note} onChange={(e) => onNote(e.target.value)} placeholder="Add a private note, e.g. “Check the traversal logic at the end of the lab.”" />
        <div className="mt-2 flex justify-end"><Button size="sm" v="ghost" onClick={() => onNote('')} disabled={!note}>Clear note</Button></div>
      </Section>
    </Drawer>
  )
}
