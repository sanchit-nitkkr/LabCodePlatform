import { agg, r1, short, topicStats, type Insight } from './analytics'
import type { ActivityDay, LabRecord, ProblemRecord } from '@/services/students/types'

/* Student-side derivations computed from the records an API returned. */
export const attendedRecs = (mine: LabRecord[]) => mine.filter((r) => r.attended).slice().sort((a, b) => a.date.localeCompare(b.date))
export const marksOf = (p: ProblemRecord) => Math.round(p.marks * p.credit)
export const labMarks = (r: LabRecord) => ({ earned: r.problems.reduce((s, p) => s + marksOf(p), 0), total: r.problems.reduce((s, p) => s + p.marks, 0) })

export const weeklyTotals = (grid: ActivityDay[][], n = 8) => grid.slice(-n).map((w) => ({ x: new Date(w[0].date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), Lab: w.reduce((s, d) => s + d.lab, 0), Practice: w.reduce((s, d) => s + d.practice, 0) }))

/* ───────── independent solving ───────── */
export function unassisted(mine: LabRecord[]) {
  const solved = attendedRecs(mine).flatMap((r) => r.problems.filter((p) => p.solved).map((p) => ({ p, lab: short(r.title) })))
  const last = solved.slice(-10), free = last.filter((x) => x.p.ai === 0).length
  let streak = 0; for (let i = solved.length - 1; i >= 0 && solved[i].p.ai === 0; i--) streak++
  const attempted = attendedRecs(mine).flatMap((r) => r.problems.filter((p) => p.attempted))
  const assisted = attempted.filter((p) => p.ai > 0)
  const allFree = solved.filter((x) => x.p.ai === 0).length
  return { last: last.length, lastFree: free, streak, solved: solved.length, solvedFree: allFree, rate: solved.length ? Math.round((allFree / solved.length) * 100) : 0, attempted: attempted.length, assisted: assisted.length }
}

/* ───────── insights ───────── */
export function studentInsights(mine: LabRecord[], peers: LabRecord[]): Insight[] {
  const out: Insight[] = [], att = attendedRecs(mine), A = att.map((r) => ({ r, g: agg([r]) }))
  if (A.length >= 2) {
    const a = A[A.length - 1], b = A[A.length - 2], d = r1(a.g.acceptance - b.g.acceptance)
    out.push({ id: 'acc', tone: d > 0 ? 'ok' : 'neutral', title: d > 0 ? `Accuracy improved by ${Math.round(d)} percentage points` : d === 0 ? 'Accuracy held steady' : `Accuracy dipped ${Math.abs(Math.round(d))} points. That happens`, evidence: `${short(b.r.title)} to ${short(a.r.title)}: ${Math.round(b.g.acceptance)}% to ${Math.round(a.g.acceptance)}% of your submissions accepted.${d < 0 ? ' Revisit the problems that took the most attempts.' : ''}` })
    const t = r1(b.g.solveMin - a.g.solveMin)
    if (a.g.solveMin && b.g.solveMin) out.push({ id: 'time', tone: t > 0 ? 'ok' : 'neutral', title: t > 0 ? `Average solving time decreased by ${Math.max(1, Math.round(t))} minute${Math.round(t) === 1 ? '' : 's'}` : 'Solving time went up a little', evidence: `${b.g.solveMin} min in ${short(b.r.title)} and ${a.g.solveMin} min in ${short(a.r.title)}.${t <= 0 ? ' Harder problems usually take longer, so compare like with like.' : ''}` })
  }
  const cm = new Map(topicStats(peers).map((t) => [t.topic, t]))
  let ts = topicStats(mine).filter((t) => t.attended >= 2)
  if (ts.length < 2) ts = topicStats(mine)
  const rows = ts.map((t) => ({ ...t, cls: cm.get(t.topic)?.solveRate ?? 0, d: t.solveRate - (cm.get(t.topic)?.solveRate ?? 0) })).sort((x, y) => y.d - x.d)
  if (rows.length >= 2) {
    const best = rows[0], worst = rows[rows.length - 1]
    if (best.d > 0) out.push({ id: 'best', tone: 'ok', title: `${best.topic} is your strongest topic`, evidence: `You solved ${best.solved} of ${best.attended} problems (${Math.round(best.solveRate)}%), against ${Math.round(best.cls)}% for the class.` })
    if (worst.d < 0) out.push({ id: 'weak', tone: 'warn', title: `${worst.topic} requires more practice`, evidence: `${worst.solved} of ${worst.attended} solved (${Math.round(worst.solveRate)}%) against ${Math.round(worst.cls)}% for the class. A few extra problems here would lift your overall score fastest.` })
  }
  const u = unassisted(mine)
  if (u.last >= 4) out.push({ id: 'ai', tone: 'ai', title: `${u.lastFree} of your last ${u.last} problems were solved without recorded AI assistance`, evidence: u.streak >= 3 ? `That includes a streak of ${u.streak} independent solves. Using the assistant within a lab’s rules is always fine.` : 'Using the assistant within a lab’s rules is always fine. This only describes what was recorded.' })
  return out
}

