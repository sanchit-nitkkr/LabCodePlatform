'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { EyeOff, Info, ShieldCheck } from 'lucide-react'
import { RANK_WEIGHTS, agg, composite, short, type Agg } from '@/lib/analytics'
import { useStored } from '../monitor-bits'
import { Filter } from '../analytics-bits'
import { ChartCard, Lines, Move, Panel, StatCard } from '../charts'
import { Avatar, Badge, Card, Page, Segmented, Sparkline, cn } from '../ui'
import { Ring } from './bits'
import { useStudent } from './StudentProvider'

const SCOPES = [{ value: 'subject', label: 'Subject' }, { value: 'semester', label: 'Semester' }, { value: 'lab', label: 'Lab' }] as const
type Scope = (typeof SCOPES)[number]['value']
type Row = { id: string; name: string; roll: string; rank: number; a: Agg; comp: number; move: number | null; hist: number[]; me: boolean }

export function Leaderboard() {
  const { me, ds, rk, completed, missed, a: mineAgg } = useStudent()
  const [scope, setScope] = useState<Scope>('subject')
  const labs = useMemo(() => [...completed, ...missed].sort((x, y) => y.rec.date.localeCompare(x.rec.date)), [completed, missed])
  const [labCode, setLabCode] = useState(labs[0]?.s.id ?? '')
  const [prefs] = useStored<{ name?: 'full' | 'initials' }>('lc-stu-prefs:' + me.rollNo, {})
  const shown = (n: string, mine: boolean) => (mine && prefs.name === 'initials' ? n.split(' ').map((w) => w[0]).join('. ') + '.' : n)

  const anyVisible = completed.some((x) => x.s.settings.showLeaderboard) || missed.some((x) => x.s.settings.showLeaderboard)
  const lab = labs.find((x) => x.s.id === labCode)
  const visible = scope === 'lab' ? !!lab?.s.settings.showLeaderboard : anyVisible

  const rows = useMemo<Row[]>(() => {
    if (!rk) return []
    if (scope === 'lab') {
      if (!lab) return []
      const rs = ds.recs.filter((r) => r.key === lab.rec.key && r.attended).map((r) => ({ r, a: agg([r]) })).sort((x, y) => y.r.score - x.r.score || (x.a.solveMin || 999) - (y.a.solveMin || 999) || x.r.sid.localeCompare(y.r.sid))
      return rs.map(({ r, a }, i) => { const s = ds.students.get(r.sid)!; return { id: s.id, name: s.name, roll: s.rollNo, rank: i + 1, a, comp: r.score, move: null, hist: [], me: s.id === me.id } })
    }
    const members = scope === 'subject' ? [...ds.ranks].filter(([, x]) => x.pool === rk.pool).map(([id]) => id) : ds.students.size ? [...ds.students.values()].filter((s) => s.branch === me.branch && s.semester === me.semester && ds.bySid.has(s.id)).map((s) => s.id) : []
    const list = members.map((id) => { const s = ds.students.get(id)!, a = agg(ds.bySid.get(id) ?? []), r = ds.ranks.get(id); return { id, s, a, comp: composite(a), r } })
    list.sort((x, y) => y.comp - x.comp || (x.a.solveMin || 999) - (y.a.solveMin || 999) || x.s.rollNo.localeCompare(y.s.rollNo))
    return list.map((x, i) => ({ id: x.id, name: x.s.name, roll: x.s.rollNo, rank: scope === 'subject' ? x.r?.rank ?? i + 1 : i + 1, a: x.a, comp: x.comp, move: x.r && x.r.prev !== null ? x.r.prev - x.r.rank : null, hist: x.r?.hist ?? [], me: x.id === me.id }))
  }, [scope, ds, rk, lab, me])
  const sorted = useMemo(() => rows.slice().sort((x, y) => x.rank - y.rank), [rows])
  const myRow = sorted.find((r) => r.me)
  const top = sorted.slice(0, 10)
  const n = sorted.length, idx = myRow ? sorted.indexOf(myRow) : -1
  const context = myRow && myRow.rank > 10 ? sorted.slice(Math.max(10, idx - 1), idx + 2) : []
  const percentile = myRow && n > 1 ? Math.round(((n - myRow.rank) / (n - 1)) * 100) : 100
  const ahead = idx > 0 ? sorted[idx - 1] : null
  const poolAss = ds.pools.find((p) => p.key === rk?.pool)?.assessments ?? []
  const rankData = rk ? rk.hist.map((r, i) => ({ x: poolAss[i]?.short ?? `Lab ${i + 1}`, Rank: r })) : []
  const podium = [top[1], top[0], top[2]].filter(Boolean)

  const line = (r: Row) => (
    <tr key={r.id} className={cn('border-b border-line last:border-0', r.me ? 'bg-brandsoft/60' : 'hover:bg-hover/50')}>
      <td className="py-2.5 pl-4 pr-3"><span className={cn('num inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[13px] font-semibold', r.me ? 'bg-brand text-white' : 'text-ink2')}>{r.rank}</span></td>
      <td className="px-3">{scope === 'lab' ? <span className="text-faint">–</span> : <Move d={r.move} />}</td>
      <td className="px-3"><div className="flex items-center gap-2.5"><Avatar name={shown(r.name, r.me)} size={26} color={r.me ? '#4f46e5' : '#8b93a1'} /><span className={cn('truncate font-medium', r.me && 'text-brandink')}>{shown(r.name, r.me)}</span>{r.me && <Badge tone="brand">You</Badge>}</div></td>
      <td className="num px-3 text-right font-semibold">{scope === 'lab' ? Math.round(r.comp) : Math.round(r.a.score)}%</td>
      <td className="num px-3 text-right text-ink2">{Math.round(r.a.acceptance)}%</td>
      <td className="num px-3 text-right text-ink2">{r.a.solved}<span className="text-faint">/{r.a.assigned}</span></td>
      <td className="py-2 pl-3 pr-4"><div className="w-20">{r.hist.length > 1 ? <Sparkline data={r.hist.map((x) => -x)} height={24} color={r.me ? 'var(--brand)' : 'var(--c-slate)'} /> : <span className="text-[11px] text-faint">–</span>}</div></td>
    </tr>
  )

  return (
    <Page className="max-w-[1100px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow">My workspace</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Leaderboard</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">See how you stack up and how you’ve moved. Your teacher decides what’s visible, and AI assistance is never part of a leaderboard.</p></div>
        <div className="flex flex-wrap items-center gap-2"><Segmented label="Ranking scope" value={scope} onChange={setScope} options={SCOPES} />{scope === 'lab' && labs.length > 0 && <Filter label="Lab" value={labCode} onChange={setLabCode} options={labs.map((x) => ({ value: x.s.id, label: x.s.title }))} width={320} />}</div></header>

      {!rk ? <Card><p className="text-[13px] text-muted">Rankings start after your first completed lab.</p></Card> : !visible ? (
        <Card pad="p-8" className="text-center">
          <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl border border-line bg-sunken text-muted"><EyeOff size={19} /></div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{scope === 'lab' ? 'Your teacher keeps this lab’s ranking private' : 'Rankings are turned off for your class'}</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-muted">{scope === 'lab' ? 'You can still see your own results, and switch to another lab or scope to see where rankings are shared.' : 'Your teacher hasn’t shared class rankings yet. Your own progress is always available in My Performance.'}</p>
          {scope === 'lab' && lab && <div className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-3 text-left"><StatCard label="Your score" value={lab.rec.attended ? lab.rec.score : '–'} unit={lab.rec.attended ? '%' : undefined} /><StatCard label="Class average" value={ds.recs.filter((r) => r.key === lab.rec.key && r.attended).length ? Math.round(agg(ds.recs.filter((r) => r.key === lab.rec.key)).score) : '–'} unit="%" /></div>}
          <Link href="/student/performance" className="mt-5 inline-block text-[13px] font-medium text-brandink hover:underline">Go to My Performance</Link>
        </Card>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            {podium.length >= 3 && (
              <div className="grid grid-cols-3 items-end gap-3" aria-label="Top three">
                {podium.map((r) => { const first = r.rank === 1; return (
                  <div key={r.id} className={cn('rounded-card border px-4 pb-4 pt-4 text-center shadow-[0_1px_2px_rgb(16_24_40/.03)]', first ? 'border-brandline bg-gradient-to-b from-brandsoft to-surface pb-6 pt-5' : 'border-line bg-surface', r.me && 'ring-2 ring-brand/50')}>
                    <div className={cn('num mx-auto flex size-9 items-center justify-center rounded-full text-[15px] font-semibold', first ? 'bg-brand text-white' : 'bg-sunken text-ink2')}>{r.rank}</div>
                    <div className="mt-2 truncate text-[13.5px] font-semibold">{shown(r.name, r.me)}{r.me && <span className="ml-1 text-brandink">(you)</span>}</div>
                    <div className="num mt-0.5 text-[22px] font-semibold tracking-[-0.02em]">{scope === 'lab' ? Math.round(r.comp) : Math.round(r.a.score)}<span className="text-[13px] text-muted">%</span></div>
                    <div className="num text-[11.5px] text-muted">{Math.round(r.a.acceptance)}% accuracy · {r.a.solved} solved</div>
                  </div>) })}
              </div>)}
            <Card pad="p-0" className="overflow-hidden" aria-label="Leaderboard table">
              <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[13px]">
                <thead><tr className="border-b border-line bg-sunken/60 text-left">{['Rank', 'Move', 'Student', 'Score', 'Accuracy', 'Solved', 'History'].map((h, i) => <th key={h} scope="col" className={cn('eyebrow px-3 py-2.5 font-medium', i === 0 && 'pl-4', i >= 3 && i <= 5 && 'text-right', i === 6 && 'pr-4')}>{h}</th>)}</tr></thead>
                <tbody>{top.slice(podium.length >= 3 ? 3 : 0).map(line)}
                  {context.length > 0 && <><tr><td colSpan={7} className="border-b border-line bg-sunken/40 py-1.5 text-center text-[11px] tracking-widest text-faint">· · ·</td></tr>{context.map(line)}</>}</tbody></table></div>
              <p className="border-t border-line px-4 py-2.5 text-[12px] text-faint">Showing the top 10{context.length ? ' and your position' : ''} of {n}. Score is {scope === 'lab' ? 'your score in this lab' : 'average score across labs'}.</p>
            </Card>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-5">
            {myRow ? (
              <Panel title="Your position" sub={scope === 'lab' ? lab?.s.title : scope === 'subject' ? rk.pool : `${me.branch} · ${me.semester}`}>
                <div className="flex items-center gap-4"><Ring value={percentile} size={96} stroke={9} label={`Percentile ${percentile}`}><span className="num text-[22px] font-semibold leading-none">{percentile}</span><span className="text-[10px] uppercase tracking-wide text-muted">percentile</span></Ring>
                  <div><div className="flex items-baseline gap-1.5"><span className="num text-[30px] font-semibold leading-none tracking-[-0.03em]">#{myRow.rank}</span><span className="num text-[13px] text-muted">of {n}</span></div>{scope !== 'lab' && <div className="mt-1.5"><Move d={myRow.move} /></div>}</div></div>
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3"><div><dt className="text-[11.5px] text-muted">Score</dt><dd className="num mt-0.5 text-[16px] font-semibold">{Math.round(scope === 'lab' ? myRow.comp : myRow.a.score)}%</dd></div><div><dt className="text-[11.5px] text-muted">Accuracy</dt><dd className="num mt-0.5 text-[16px] font-semibold">{Math.round(myRow.a.acceptance)}%</dd></div><div><dt className="text-[11.5px] text-muted">Solved</dt><dd className="num mt-0.5 text-[16px] font-semibold">{myRow.a.solved}</dd></div></dl>
                <p className="mt-4 rounded-lg bg-sunken/70 px-3 py-2 text-[12.5px] leading-relaxed text-ink2">{ahead ? `You’re ${Math.max(0.1, Math.round((ahead.comp - myRow.comp) * 10) / 10)} ${scope === 'lab' ? 'points' : 'ranking points'} behind #${ahead.rank}. ${scope === 'lab' ? '' : 'One extra solved problem could close that.'}` : 'You’re at the top. Keep the streak going.'}</p>
              </Panel>) : <Panel title="Your position"><p className="text-[13px] text-muted">You weren’t part of this ranking. Switch scope to see where you stand.</p></Panel>}
            {scope !== 'lab' && rankData.length > 1 && <ChartCard title="Your rank history" sub="After each lab (lower is better)" height={160}><Lines data={rankData} lines={[{ key: 'Rank', label: 'Class rank' }]} reversed domain={[1, rk ? Math.max(rk.of, 2) : 'auto']} fmt={(v) => `#${v}`} /></ChartCard>}
            <Panel title="How it works"><ul className="space-y-2 text-[12.5px] leading-relaxed text-muted">
              <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-faint" />{scope === 'lab' ? 'Lab rankings use your score in that lab, compared with everyone who sat it.' : `Ranking score = ${RANK_WEIGHTS.score * 100}% score, ${RANK_WEIGHTS.accuracy * 100}% accuracy, ${RANK_WEIGHTS.attendance * 100}% attendance, ${RANK_WEIGHTS.quality * 100}% quality.`}</li>
              <li className="flex gap-2"><Info size={14} className="mt-0.5 shrink-0 text-faint" />Only students who took the same assessments are compared. AI assistance is never shown or counted.</li></ul></Panel>
          </aside>
        </div>)}
    </Page>
  )
}
void short
