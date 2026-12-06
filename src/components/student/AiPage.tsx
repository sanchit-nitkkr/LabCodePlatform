'use client'
import { useMemo } from 'react'
import { Info, Sparkles, Target } from 'lucide-react'
import { byDifficulty, short, DIFFS } from '@/lib/analytics'
import type { AiRequest, LabRecord } from '@/services/students/types'
import { unassisted } from '@/lib/student-analytics'
import { fmtDate } from '../analytics-bits'
import { Bars, ChartCard, HBars, Lines, Panel } from '../charts'
import { Badge, Page, cn, diffTone } from '../ui'
import { Ring, Tile } from './bits'
import { useStudent } from './StudentProvider'

const MILESTONES = [3, 5, 10, 15, 25]
const rateFree = (recs: LabRecord[]) => { const s = recs.filter((r) => r.attended).flatMap((r) => r.problems.filter((p) => p.solved)); return s.length ? Math.round((s.filter((p) => p.ai === 0).length / s.length) * 100) : null }

export function AiPage({ requests: hist }: { requests: AiRequest[] }) {
  const { me, mine, att, peers, clsSeries, upcoming, live, ctx } = useStudent()
  const first = me.name.split(' ')[0]
  const u = useMemo(() => unassisted(mine), [mine])
  const hints = hist.filter((h) => h.type === 'Conceptual hint').length, debug = hist.length - hints
  const byLab = att.map((r) => ({ x: short(r.title), Hints: hist.filter((h) => h.labId === r.lab && h.type === 'Conceptual hint').length, Debugging: hist.filter((h) => h.labId === r.lab && h.type === 'Debugging help').length }))
  const clsFree = useMemo(() => { const m = new Map<string, number | null>(); for (const r of att) m.set(r.key, rateFree(peers.filter((x) => x.key === r.key))); return m }, [att, peers])
  const free = att.map((r) => ({ x: short(r.title), You: rateFree([r]), 'Class average': clsFree.get(r.key) ?? null }))
  const dm = byDifficulty(mine), dc = byDifficulty(peers)
  const next = MILESTONES.find((m) => m > u.streak), prevM = [...MILESTONES].reverse().find((m) => m <= u.streak) ?? 0
  const policy = (live?.s ?? upcoming[0]) ?? null
  const msg = u.rate >= 70 ? 'You solve most problems on your own. That is a strong foundation.' : u.rate >= 40 ? 'You mix independent solving with help, which is a healthy way to learn.' : 'You lean on the assistant often. Try one problem per lab entirely on your own and notice how it feels.'

  return (
    <Page className="max-w-[1100px] space-y-6">
      <header><div className="eyebrow !text-ai">My workspace</div><h1 className="mt-2 flex items-center gap-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]"><Sparkles size={20} className="text-ai" />AI Assistance</h1><p className="mt-1.5 max-w-2xl text-[13.5px] text-muted">A look at how you solve problems, with and without LabCode’s assistant. Using the assistant within a lab’s rules is allowed and is never treated as cheating. This is for your own reflection.</p></header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Tile tone="ai" eyebrow="Independent solving">
          <div className="flex flex-wrap items-center gap-6">
            <Ring value={u.rate} size={132} stroke={12} color="var(--ai)" label={`${u.rate}% of solved problems had no recorded assistance`}><span className="num text-[30px] font-semibold leading-none tracking-[-0.03em] text-ai">{u.rate}%</span><span className="mt-1 text-[10.5px] uppercase tracking-wide text-muted">unassisted</span></Ring>
            <div className="min-w-0 flex-1"><div className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">{u.solvedFree} of {u.solved} problems solved on your own</div><p className="mt-1.5 text-[13.5px] leading-relaxed text-ink2">{msg}</p></div>
          </div>
          <div className="mt-5 border-t border-ai/15 pt-4">
            <div className="mb-1.5 flex items-center justify-between text-[12.5px]"><span className="flex items-center gap-1.5 font-medium"><Target size={13} className="text-ai" />Independent streak: {u.streak} in a row</span>{next && <span className="text-muted">next milestone {next}</span>}</div>
            <div className="h-2 overflow-hidden rounded-full bg-ai/15"><div className="h-full rounded-full bg-ai transition-[width] duration-500" style={{ width: next ? `${((u.streak - prevM) / (next - prevM)) * 100}%` : '100%' }} /></div>
          </div>
        </Tile>
        <div className="grid grid-cols-2 gap-3">
          {[['AI hints requested', hints, 'conceptual questions'], ['Debugging requests', debug, 'help finding a bug'], ['Assisted problems', u.assisted, `of ${u.attempted} attempted`], ['Unassisted solve rate', `${u.rate}%`, 'solved with no request']].map(([k, v, sub]) => (
            <div key={String(k)} className="rounded-card border border-ai/20 bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgb(16_24_40/.03)]"><div className="text-[12px] text-muted">{k}</div><div className="num mt-1.5 text-[26px] font-semibold leading-none tracking-[-0.02em] text-ai">{v}</div><div className="mt-1.5 text-[12px] text-muted">{sub}</div></div>))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Requests per lab" sub="Hints and debugging requests you made" height={230} legend={[{ label: 'Hints', color: 'var(--ai)' }, { label: 'Debugging', color: 'color-mix(in oklab, var(--ai) 40%, var(--surface))' }]}>
          <Bars data={byLab} stacked bars={[{ key: 'Hints', label: 'Hints', color: 'var(--ai)' }, { key: 'Debugging', label: 'Debugging', color: 'color-mix(in oklab, var(--ai) 40%, var(--surface))' }]} />
        </ChartCard>
        <ChartCard title="Unassisted solve rate by lab" sub="Share of your solved problems with no recorded request" height={230} legend={[{ label: first, color: 'var(--ai)' }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]}>
          <Lines data={free} lines={[{ key: 'You', label: first, color: 'var(--ai)' }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} unit="%" domain={[0, 100]} gaps />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="By difficulty" sub="Share of attempted problems where you asked for help. The dark tick is the class.">
          <HBars labelWidth={110} rows={DIFFS.filter((d) => dm[d].attempted > 0).map((d) => ({ label: d, sub: `${dm[d].aiP} of ${dm[d].attempted} problems`, value: Math.round((dm[d].aiP / dm[d].attempted) * 100), marker: dc[d].attempted ? Math.round((dc[d].aiP / dc[d].attempted) * 100) : undefined, color: 'var(--ai)' }))} />
          <p className="mt-4 text-[12px] leading-relaxed text-faint">Asking for help more on harder problems is normal. It shows you using the assistant where it adds most.</p>
        </Panel>
        <Panel title={policy ? 'Rules for your next lab' : 'How assistance works'} sub={policy ? policy.title : undefined}>
          {policy && <p className="mb-3 text-[13.5px] font-medium">{ctx.catalog.sessionAiModes.find((x) => x.v === policy.settings.ai)?.t}{policy.settings.ai === 'limited' && <span className="text-muted"> · {policy.settings.aiLimit} requests per problem</span>}</p>}
          <ul className="space-y-2 text-[12.5px] leading-relaxed text-ink2">{['Hints explain concepts. Debugging help points at where to look.', 'Each lab’s teacher sets what is allowed, and the assistant follows it.', 'LabCode records requests made inside the platform. It can’t see anything outside it.', 'Using the assistant within the rules is fine and is not a mark against you.'].map((t) => <li key={t} className="flex gap-2.5"><span className="mt-[7px] size-1 shrink-0 rounded-full bg-ai" />{t}</li>)}</ul>
        </Panel>
      </div>

      <Panel title="Request history" sub={`${hist.length} request${hist.length === 1 ? '' : 's'}, newest first`} right={<Badge tone="ai"><Sparkles size={11} />Only you can see this</Badge>}>
        {hist.length === 0 ? <p className="text-[13px] text-muted">No assistant requests yet. Everything so far has been all you.</p> : <ul className="divide-y divide-line">{hist.slice(0, 12).map((h) => <li key={h.id} className="py-3 first:pt-0 last:pb-0"><div className="flex flex-wrap items-center gap-2 text-[12.5px]"><Sparkles size={12} className="text-ai" /><span className="font-medium text-ai">{h.type}</span><span className="text-ink2">{h.problem}</span><Badge tone={diffTone(h.diff)}>{h.diff}</Badge><span className="num ml-auto text-faint">{h.lab} · {fmtDate(h.at.slice(0, 10))} {h.at.slice(11)}</span></div><p className="mt-1 text-[12.5px] italic text-muted">“{h.prompt}”</p></li>)}</ul>}
        {hist.length > 12 && <p className="mt-3 text-[12px] text-faint">Showing the latest 12 of {hist.length}.</p>}
      </Panel>
      <p className="flex items-start gap-2 text-[12px] text-faint"><Info size={12} className="mt-0.5 shrink-0" />Class averages are anonymized totals. Other students’ individual assistance records are never shown.</p>
    </Page>
  )
}
void cn
