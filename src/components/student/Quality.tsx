'use client'
import { useMemo } from 'react'
import { Info, Lightbulb } from 'lucide-react'
import { agg, short } from '@/lib/analytics'
import type { QualityBasis, QualityItem, StudentCodeQualityResponse } from '@/services/students/types'
import { Lines, Panel, SERIES } from '../charts'
import { ChartCard } from '../charts'
import { Badge, Page, cn } from '../ui'
import { Gauge } from './bits'
import { useStudent } from './StudentProvider'

const BASIS: Record<QualityBasis, { l: string; tone: 'ok' | 'warn' | 'neutral'; d: string }> = {
  measured: { l: 'Measured', tone: 'ok', d: 'Calculated directly from your submissions and test runs.' },
  estimated: { l: 'Estimated', tone: 'warn', d: 'Inferred by an automated heuristic. Treat it as guidance, not a verdict.' },
  unavailable: { l: 'Unavailable', tone: 'neutral', d: 'Not enough supported data to assess this yet.' },
}

function Card({ q }: { q: QualityItem }) {
  const b = BASIS[q.basis], have = q.score !== null
  const diff = have && q.cls !== null ? q.score! - q.cls : null
  const strong = diff !== null && diff >= -2
  return (
    <li className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(16_24_40/.03)]">
      <div className="flex items-start justify-between gap-3"><h3 className="text-[14px] font-semibold tracking-[-0.01em]">{q.label}</h3><Badge tone={b.tone} className="shrink-0" >{b.l}</Badge></div>
      {have ? <>
        <div className="mt-3 flex items-baseline gap-2"><span className="num text-[30px] font-semibold leading-none tracking-[-0.03em]">{q.score}</span><span className="num text-[12px] text-muted">/ 100</span>{diff !== null && <span className={cn('num ml-auto text-[12px] font-medium', diff > 2 ? 'text-ok' : diff < -2 ? 'text-warn' : 'text-faint')}>{diff > 0 ? '+' : ''}{Math.round(diff)} vs class</span>}</div>
        <div className="relative mt-3 h-2 rounded-full bg-sunken"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${q.score}%`, background: q.basis === 'estimated' ? 'color-mix(in oklab, var(--brand) 55%, var(--surface))' : 'var(--brand)' }} />{q.cls !== null && <span className="absolute -top-0.5 h-3 w-0.5 bg-ink/70" style={{ left: `${q.cls}%` }} title={`Class average ${q.cls}`} />}</div>
      </> : <p className="mt-3 text-[13px] text-muted">No supported solutions to assess yet.</p>}
      <p className="mt-4 text-[12.5px] leading-relaxed text-muted"><span className="font-medium text-ink2">How it’s worked out. </span>{q.how}</p>
      {have && <p className="mt-2 flex items-start gap-2 rounded-lg bg-sunken/70 px-3 py-2 text-[12.5px] leading-relaxed text-ink2"><Lightbulb size={13} className="mt-0.5 shrink-0 text-faint" />{strong ? q.good : q.improve}</p>}
    </li>
  )
}

export function Quality({ quality }: { quality: StudentCodeQualityResponse }) {
  const { me, att, a, clsSeries } = useStudent()
  const first = me.name.split(' ')[0]
  const { items, complexity: cx, unsupportedTopics } = quality
  const scored = items.filter((x) => x.score !== null && x.key !== 'correctness')
  const best = scored.slice().sort((x, y) => (y.score ?? 0) - (x.score ?? 0))[0], focus = scored.slice().sort((x, y) => (x.score ?? 0) - (y.score ?? 0))[0]
  const trend = att.map((r) => ({ x: short(r.title), You: agg([r]).quality || null, 'Class average': clsSeries.get(r.key)?.quality ?? null }))
  const weak = useMemo(() => att.flatMap((r) => r.problems.filter((p) => p.quality !== null).map((p) => ({ title: p.title, lab: short(r.title), q: Math.round(p.quality as number), topic: p.topic }))).sort((x, y) => x.q - y.q).slice(0, 4), [att])
  const mism = cx.filter((x) => !x.ok).length
  return (
    <Page className="max-w-[1100px] space-y-6">
      <header><div className="eyebrow">My workspace</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Code Quality</h1><p className="mt-1.5 max-w-2xl text-[13.5px] text-muted">Eight ways of looking at the code you write, each with a plain-English explanation and one concrete thing to try. Quality is guidance for your growth and doesn’t change your marks unless a problem says it does.</p></header>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Panel title="Overall quality" sub="Estimated across your accepted solutions" className="flex flex-col items-center text-center">
          <div className="flex justify-center"><Gauge value={a.quality} size={200} color={a.quality >= 75 ? 'var(--ok)' : 'var(--warn)'} /></div>
          <dl className="mt-5 w-full space-y-2 border-t border-line pt-3 text-left text-[12.5px]">{best && <div className="flex justify-between gap-3"><dt className="text-muted">Strongest</dt><dd className="font-medium">{best.label} <span className="num text-muted">{best.score}</span></dd></div>}{focus && <div className="flex justify-between gap-3"><dt className="text-muted">Best next step</dt><dd className="font-medium">{focus.label} <span className="num text-muted">{focus.score}</span></dd></div>}</dl>
        </Panel>
        <Panel title="How to read the labels" sub="Every criterion says how trustworthy it is">
          <ul className="space-y-3">{(Object.keys(BASIS) as QualityBasis[]).map((k) => <li key={k} className="flex items-start gap-3"><Badge tone={BASIS[k].tone} className="mt-0.5 w-[88px] justify-center">{BASIS[k].l}</Badge><p className="text-[13px] leading-relaxed text-ink2">{BASIS[k].d}{k === 'unavailable' && ' Shown when a topic has no reference analysis or a submission never compiled.'}</p></li>)}</ul>
          <p className="mt-4 flex items-start gap-1.5 text-[12px] text-faint"><Info size={13} className="mt-0.5 shrink-0" />Bars show your score. The dark tick is the class average.</p>
        </Panel>
      </div>

      <ul className="grid gap-4 md:grid-cols-2">{items.map((q) => <Card key={q.key} q={q} />)}</ul>

      <Panel title="Algorithmic complexity by problem" sub="Estimated complexity of your accepted solutions against what the problem expects" right={<Badge tone="warn">Estimated</Badge>}>
        {cx.length === 0 ? <p className="text-[13px] text-muted">No accepted solutions in supported topics yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[13px]">
            <thead><tr className="border-b border-line text-left">{['Problem', 'Expected', 'Your solution', 'Result'].map((h) => <th key={h} scope="col" className="eyebrow py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{cx.slice(0, 10).map((r) => <tr key={r.id} className="border-b border-line last:border-0"><td className="py-2.5 pr-3"><div className="font-medium">{r.problem}</div><div className="text-[11.5px] text-faint">{r.lab} · {r.topic}</div></td><td className="pr-3 font-mono text-[12px] text-ink2">{r.expected}</td><td className="pr-3 font-mono text-[12px] text-ink2">{r.estimated}</td><td>{r.ok ? <Badge tone="ok">Matches</Badge> : <Badge tone="warn">Could be tighter</Badge>}</td></tr>)}</tbody></table></div>)}
        <p className="mt-4 text-[12px] leading-relaxed text-faint">{mism > 0 ? `${mism} solution${mism > 1 ? 's' : ''} look${mism === 1 ? 's' : ''} slower than expected. Look for nested loops or repeated scans. ` : ''}Complexity is unavailable for {unsupportedTopics.join(' and ')} problems, where there is no loop structure to analyse.</p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Quality over time" sub="Estimated quality of accepted solutions per lab" height={220} legend={[{ label: first, color: SERIES[0] }, { label: 'Class average', color: 'var(--c-slate)', dashed: true }]}>
          <Lines data={trend} lines={[{ key: 'You', label: first, color: SERIES[0] }, { key: 'Class average', label: 'Class average', color: 'var(--c-slate)', dashed: true, width: 1.5 }]} domain={[50, 100]} gaps />
        </ChartCard>
        <Panel title="Solutions worth another look" sub="Lowest estimated quality, so the easiest wins">
          <ul className="divide-y divide-line">{weak.map((w, i) => <li key={i} className="flex items-center gap-3 py-2.5 text-[13px] first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><div className="truncate font-medium">{w.title}</div><div className="text-[11.5px] text-faint">{w.lab} · {w.topic}</div></div><div className="h-1.5 w-20 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-warn" style={{ width: `${w.q}%` }} /></div><span className="num w-8 text-right font-medium">{w.q}</span></li>)}</ul>
        </Panel>
      </div>
    </Page>
  )
}
