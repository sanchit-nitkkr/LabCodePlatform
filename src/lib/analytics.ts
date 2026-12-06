import { h01 } from '@/services/shared/hash'
import type { Diff } from '@/services/shared/types'
import type { CompletedLab, LabRecord, Outcome, ProblemRecord, StudentSummary } from '@/services/students/types'

/* Derived analytics. Everything here is computed from the records an API returned (see services/students);
   the per-student, per-problem and per-submission records themselves are produced by the data source. */
export type { Diff, Outcome }
export type Assessment = { key: string; title: string; short: string; subject: string; branch: string; semester: string; date: string; pool: string; idx: number }
export type Agg = {
  n: number; attended: number; score: number; attendance: number; submitRate: number; acceptance: number; firstAttempt: number; solveMin: number; quality: number; aiRate: number
  completion: number; solved: number; assigned: number; attempted: number; subs: number; accepted: number; attempts: number; ai: number; labsDone: number
}
export type RankInfo = { pool: string; rank: number; prev: number | null; hist: number[]; of: number; composite: number; compHist: number[]; percentile: number }
export type Dataset = {
  recs: LabRecord[]; bySid: Map<string, LabRecord[]>; assess: Assessment[]; students: Map<string, StudentSummary>; labs: Map<string, CompletedLab>
  ranks: Map<string, RankInfo>; pools: { key: string; label: string; branch: string; semester: string; subject: string; size: number; assessments: Assessment[] }[]
}

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n))
const r1 = (n: number) => Math.round(n * 10) / 10
export const short = (title: string) => title.split(' · ')[0]
export const OUTCOME_LABEL: Record<Outcome | 'AC', string> = { AC: 'Accepted', WA: 'Wrong answer', CE: 'Compile error', RE: 'Runtime error', TLE: 'Time limit' }

export const assessKey = (l: Pick<CompletedLab, 'subject' | 'branch' | 'semester' | 'title'>) => `${l.subject}|${l.branch}|${l.semester}|${l.title}`
export const poolKey = (l: { subject: string; branch: string; semester: string }) => `${l.branch} · ${l.semester} · ${l.subject}`

export function buildDataset(studentList: StudentSummary[], labList: CompletedLab[], recs: LabRecord[]): Dataset {
  const students = new Map(studentList.map((s) => [s.id, s]))
  const labs = new Map(labList.map((l) => [l.id, l]))
  const sorted = labList.slice().sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
  const assess: Assessment[] = []
  for (const l of sorted) {
    const key = assessKey(l)
    if (!assess.some((a) => a.key === key)) assess.push({ key, title: l.title, short: short(l.title), subject: l.subject, branch: l.branch, semester: l.semester, date: l.date, pool: poolKey(l), idx: assess.filter((a) => a.pool === poolKey(l)).length })
  }
  const bySid = new Map<string, LabRecord[]>()
  for (const r of recs) { const l = bySid.get(r.sid); if (l) l.push(r); else bySid.set(r.sid, [r]) }
  const ds: Dataset = { recs, bySid, assess, students, labs, ranks: new Map(), pools: [] }
  computeRanks(ds)
  return ds
}

/* ───────── aggregation ───────── */
export function agg(recs: LabRecord[]): Agg {
  let attended = 0, scoreSum = 0, subs = 0, accepted = 0, assigned = 0, attempted = 0, first = 0, mins = 0, qSum = 0, qN = 0, aiP = 0, aiReq = 0, submitted = 0
  for (const r of recs) {
    assigned += r.problems.length
    if (!r.attended) continue
    attended++; scoreSum += r.score
    let any = false
    for (const p of r.problems) {
      if (p.subs > 0) any = true
      subs += p.subs; aiReq += p.ai
      if (p.attempted) { attempted++; if (p.ai > 0) aiP++ }
      if (p.solved) { accepted++; mins += p.mins; if (p.firstTry) first++; if (p.quality !== null) { qSum += p.quality; qN++ } }
    }
    if (any) submitted++
  }
  const n = recs.length
  return {
    n, attended, score: attended ? r1(scoreSum / attended) : 0, attendance: n ? r1((attended / n) * 100) : 0, submitRate: n ? r1((submitted / n) * 100) : 0,
    acceptance: subs ? r1((accepted / subs) * 100) : 0, firstAttempt: attempted ? r1((first / attempted) * 100) : 0, solveMin: accepted ? r1(mins / accepted) : 0, quality: qN ? r1(qSum / qN) : 0,
    aiRate: attempted ? r1((aiP / attempted) * 100) : 0, completion: assigned ? r1((accepted / assigned) * 100) : 0, solved: accepted, assigned, attempted, subs, accepted, attempts: attempted ? r1(subs / attempted) : 0, ai: aiReq, labsDone: attended,
  }
}
export function series(recs: LabRecord[], assess: Assessment[]) {
  const by = new Map<string, LabRecord[]>()
  for (const r of recs) { const l = by.get(r.key); if (l) l.push(r); else by.set(r.key, [r]) }
  return assess.filter((a) => by.has(a.key)).map((a) => ({ a, g: agg(by.get(a.key)!) }))
}
export function median(v: number[]) { if (!v.length) return 0; const s = v.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
export function quantile(sorted: number[], q: number) { if (!sorted.length) return 0; const p = (sorted.length - 1) * q, b = Math.floor(p); return sorted[b] + (sorted[Math.min(sorted.length - 1, b + 1)] - sorted[b]) * (p - b) }
export function boxStats(v: number[]) {
  const s = v.slice().sort((a, b) => a - b)
  if (!s.length) return null
  const q1 = quantile(s, 0.25), q2 = quantile(s, 0.5), q3 = quantile(s, 0.75), iqr = q3 - q1
  const lo = s.find((x) => x >= q1 - 1.5 * iqr) ?? s[0], hi = [...s].reverse().find((x) => x <= q3 + 1.5 * iqr) ?? s[s.length - 1]
  return { n: s.length, min: s[0], max: s[s.length - 1], q1, q2, q3, lo, hi, out: s.filter((x) => x < lo || x > hi), mean: s.reduce((a, b) => a + b, 0) / s.length }
}
export function problemStats(recs: LabRecord[]) {
  const m = new Map<string, { pid: string; title: string; topic: string; diff: Diff; lab: string; attended: number; attempted: number; solved: number; subs: number; first: number; mins: number; ai: number }>()
  for (const r of recs) if (r.attended) for (const p of r.problems) {
    const k = r.key + '|' + p.pid
    const c = m.get(k) ?? { pid: p.pid, title: p.title, topic: p.topic, diff: p.diff, lab: short(r.title), attended: 0, attempted: 0, solved: 0, subs: 0, first: 0, mins: 0, ai: 0 }
    c.attended++; c.subs += p.subs; c.ai += p.ai
    if (p.attempted) c.attempted++
    if (p.solved) { c.solved++; c.mins += p.mins; if (p.firstTry) c.first++ }
    m.set(k, c)
  }
  return [...m.values()].map((c) => ({ ...c, acceptance: c.subs ? r1((c.solved / c.subs) * 100) : 0, solveRate: c.attended ? r1((c.solved / c.attended) * 100) : 0, avgMins: c.solved ? r1(c.mins / c.solved) : 0 }))
}
export function topicStats(recs: LabRecord[]) {
  const m = new Map<string, { topic: string; attended: number; solved: number; subs: number; attempted: number }>()
  for (const r of recs) if (r.attended) for (const p of r.problems) {
    const c = m.get(p.topic) ?? { topic: p.topic, attended: 0, solved: 0, subs: 0, attempted: 0 }
    c.attended++; c.subs += p.subs; if (p.solved) c.solved++; if (p.attempted) c.attempted++
    m.set(p.topic, c)
  }
  return [...m.values()].map((c) => ({ ...c, acceptance: c.subs ? r1((c.solved / c.subs) * 100) : 0, solveRate: c.attended ? r1((c.solved / c.attended) * 100) : 0 }))
}
export function byDifficulty(recs: LabRecord[]) {
  const out = { Easy: { assigned: 0, solved: 0, ai: 0, attempted: 0, aiP: 0 }, Medium: { assigned: 0, solved: 0, ai: 0, attempted: 0, aiP: 0 }, Hard: { assigned: 0, solved: 0, ai: 0, attempted: 0, aiP: 0 } }
  for (const r of recs) if (r.attended) for (const p of r.problems) { const o = out[p.diff]; o.assigned++; if (p.solved) o.solved++; if (p.attempted) { o.attempted++; o.ai += p.ai; if (p.ai > 0) o.aiP++ } }
  return out
}
export const DIFFS: Diff[] = ['Easy', 'Medium', 'Hard']

/* ───────── ranking ───────── */
export const RANK_WEIGHTS = { score: 0.5, accuracy: 0.2, attendance: 0.15, quality: 0.15 } as const
export const composite = (a: Agg) => RANK_WEIGHTS.score * a.score + RANK_WEIGHTS.accuracy * a.acceptance + RANK_WEIGHTS.attendance * a.attendance + RANK_WEIGHTS.quality * a.quality
function computeRanks(ds: Dataset) {
  const pools = new Map<string, Assessment[]>()
  for (const a of ds.assess) { const l = pools.get(a.pool); if (l) l.push(a); else pools.set(a.pool, [a]) }
  for (const [pool, list] of pools) {
    const keys = list.map((a) => a.key)
    const members = new Set<string>(); for (const r of ds.recs) if (keys.includes(r.key)) members.add(r.sid)
    const ids = [...members]
    const hist = new Map<string, number[]>(), comp = new Map<string, number[]>()
    ids.forEach((id) => { hist.set(id, []); comp.set(id, []) })
    for (let k = 0; k < list.length; k++) {
      const upto = new Set(keys.slice(0, k + 1))
      const rows = ids.map((id) => { const rs = (ds.bySid.get(id) ?? []).filter((r) => upto.has(r.key)); const a = agg(rs); return { id, c: composite(a), t: a.solveMin || 999, roll: ds.students.get(id)?.rollNo ?? '' } })
      rows.sort((x, y) => y.c - x.c || x.t - y.t || x.roll.localeCompare(y.roll))
      rows.forEach((r, i) => { hist.get(r.id)!.push(i + 1); comp.get(r.id)!.push(r1(r.c)) })
    }
    const first = list[0]
    ds.pools.push({ key: pool, label: pool, branch: first.branch, semester: first.semester, subject: first.subject, size: ids.length, assessments: list })
    for (const id of ids) {
      const h = hist.get(id)!, rank = h[h.length - 1]
      ds.ranks.set(id, { pool, rank, prev: h.length > 1 ? h[h.length - 2] : null, hist: h, of: ids.length, composite: comp.get(id)![h.length - 1], compHist: comp.get(id)!, percentile: ids.length > 1 ? Math.round(((ids.length - rank) / (ids.length - 1)) * 100) : 100 })
    }
  }
  ds.pools.sort((a, b) => b.size - a.size)
}

/* ───────── student detail helpers ───────── */
export const QUALITY_CRITERIA = ['Readability', 'Naming', 'Structure', 'Efficiency', 'Edge cases', 'Documentation'] as const
/** Splits a solved problem's overall quality score into criteria. Deterministic offsets stand in for a real analyser. */
export function qualityBreakdown(sid: string, recs: LabRecord[]) {
  const qs = recs.flatMap((r) => r.problems.filter((p) => p.quality !== null).map((p) => p.quality as number))
  const base = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0
  return QUALITY_CRITERIA.map((c) => ({ criterion: c, value: qs.length ? Math.round(clamp(base + (h01(sid, 'qc', c) - 0.5) * 22 - (c === 'Documentation' ? 6 : 0))) : 0 }))
}
/* ───────── filtering ───────── */
export type Filters = { from?: string; year?: string; branch?: string; semester?: string; subject?: string; group?: string; lab?: string }
export const ALL = 'All'
export function filterRecs(recs: LabRecord[], f: Filters) {
  return recs.filter((r) => (!f.from || r.date >= f.from) && (!f.year || f.year === ALL || r.year === f.year) && (!f.branch || f.branch === ALL || r.branch === f.branch) && (!f.semester || f.semester === ALL || r.semester === f.semester) && (!f.subject || f.subject === ALL || r.subject === f.subject) && (!f.group || f.group === ALL || r.group === f.group) && (!f.lab || f.lab === ALL || r.key === f.lab))
}
export const shiftDate = (d: string, days: number) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + days); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }

/* ───────── insights ───────── */
export type Insight = { id: string; tone: 'ok' | 'warn' | 'neutral' | 'ai'; title: string; evidence: string; tab?: string }
export function buildInsights(recs: LabRecord[], assess: Assessment[]): Insight[] {
  const out: Insight[] = []
  const ser = series(recs, assess)
  if (ser.length >= 2) {
    const a = ser[ser.length - 1], b = ser[ser.length - 2], d = r1(a.g.acceptance - b.g.acceptance)
    out.push({ id: 'acc', tone: d >= 0 ? 'ok' : 'warn', tab: 'Submissions', title: d === 0 ? `Class accuracy was unchanged in ${a.a.short}` : `Class accuracy ${d > 0 ? 'improved' : 'dipped'} in ${a.a.short} compared with ${b.a.short}`, evidence: `Accepted share of submissions: ${b.g.acceptance}% → ${a.g.acceptance}% (${a.g.subs} submissions in ${a.a.short}).` })
    if (ser.length >= 4) {
      const h = Math.floor(ser.length / 2), early = ser.slice(0, h), late = ser.slice(-h)
      const avg = (l: typeof ser) => l.reduce((s, x) => s + x.g.solveMin, 0) / l.length
      const e = avg(early), l = avg(late), delta = r1(l - e)
      out.push({ id: 'time', tone: delta <= 0 ? 'ok' : 'warn', tab: 'Performance', title: `Average solving time has ${delta <= 0 ? 'decreased' : 'increased'}`, evidence: `${r1(e)} min across the first ${h} labs vs ${r1(l)} min across the last ${h}. Problem mix differs between labs, so compare with care.` })
    }
  }
  const topics = topicStats(recs).filter((t) => t.subs >= 25).sort((x, y) => x.acceptance - y.acceptance)
  if (topics.length >= 2) {
    const t = topics[0], next = topics[1]
    out.push({ id: 'topic', tone: 'warn', tab: 'Topics', title: `${t.topic} has the lowest acceptance rate`, evidence: `${t.acceptance}% of ${t.subs} submissions were accepted, against ${next.acceptance}% for ${next.topic}, the next lowest.` })
  }
  const dif = byDifficulty(recs)
  const tiers = DIFFS.filter((k) => dif[k].attempted >= 20)
  if (tiers.length >= 2) {
    const hi = tiers[tiers.length - 1], lo = tiers[0]
    const rate = (k: Diff) => r1(dif[k].ai / dif[k].attempted)
    if (rate(hi) > rate(lo)) out.push({ id: 'ai', tone: 'ai', tab: 'AI assistance', title: `Recorded AI assistance is higher on ${hi === 'Hard' ? 'difficult' : 'harder'} problems`, evidence: `${rate(hi)} recorded requests per attempted ${hi} problem vs ${rate(lo)} on ${lo} ones. This describes recorded use only and does not show that assistance affected results.` })
  }
  const sg = new Map<string, LabRecord[]>(); for (const r of recs) { const l = sg.get(r.group); if (l) l.push(r); else sg.set(r.group, [r]) }
  if (sg.size >= 2) {
    const rows = [...sg].map(([g, rs]) => ({ g, a: agg(rs) })).sort((x, y) => y.a.attendance - x.a.attendance)
    const gap = r1(rows[0].a.attendance - rows[rows.length - 1].a.attendance)
    if (gap >= 2) out.push({ id: 'att', tone: 'neutral', tab: 'Performance', title: `Attendance differs by ${gap} points between groups`, evidence: `${rows[0].g}: ${rows[0].a.attendance}% · ${rows[rows.length - 1].g}: ${rows[rows.length - 1].a.attendance}% across ${rows[0].a.n + rows[rows.length - 1].a.n} lab participations.` })
  }
  return out
}
export { r1, clamp }
