import { agg, clamp, r1, short } from '@/lib/analytics'
import { attendedRecs } from '@/lib/student-analytics'
import { h01 } from '../../shared/hash'
import type { ActivityDay, ComplexityRow, LabRecord, ProblemRecord, QualityBasis, QualityItem } from '../types'

/* MOCK DATA SOURCE. Detail records for the student workspace, generated deterministically from the lab records.
   A backend replaces these with stored activity, analyser output and teacher feedback. */

/* ───────── activity ───────── */
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const WD_WEIGHT = [0.5, 0.46, 0.46, 0.5, 0.4, 0.26, 0.3] // Mon..Sun chance of a practice session
/** Weeks (Mon..Sun columns) of submission counts: lab submissions plus simulated practice on the problem library. */
export function activityGrid(sid: string, mine: LabRecord[], today: string, weeks = 36): ActivityDay[][] {
  const lab = new Map<string, number>()
  for (const r of mine) if (r.attended) lab.set(r.date, (lab.get(r.date) ?? 0) + r.problems.reduce((s, p) => s + p.subs, 0))
  const t = new Date(today + 'T00:00:00'), mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7) - (weeks - 1) * 7)
  const engage = 0.55 + 0.7 * h01(sid, 'engage')
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const day = new Date(mon); day.setDate(mon.getDate() + w * 7 + d)
    const date = iso(day), future = date > today
    const l = future ? 0 : lab.get(date) ?? 0
    const practice = future || lab.has(date) ? 0 : h01(sid, date, 'pr') < WD_WEIGHT[d] * engage ? 1 + Math.floor(h01(sid, date, 'prn') * 4) : 0
    return { date, n: l + practice, lab: l, practice, future }
  }))
}

/* ───────── code quality (eight criteria) ───────── */
const SUPPORTED: Record<string, { expected: string; worse: string }> = {
  'Arrays & Searching': { expected: 'O(log n)', worse: 'O(n)' }, 'Linked Lists': { expected: 'O(n)', worse: 'O(n²)' }, 'Stacks & Queues': { expected: 'O(1) per operation', worse: 'O(n) per operation' },
  Hashing: { expected: 'O(1) average lookup', worse: 'O(n) lookup' }, Trees: { expected: 'O(n)', worse: 'O(n²)' }, Sorting: { expected: 'O(n log n)', worse: 'O(n²)' }, Recursion: { expected: 'O(n) with memoisation', worse: 'O(2ⁿ)' },
  Heaps: { expected: 'O(log n) per operation', worse: 'O(n) per operation' }, Graphs: { expected: 'O(V + E)', worse: 'O(V²)' }, Strings: { expected: 'O(n)', worse: 'O(n²)' },
}
export const UNSUPPORTED_TOPICS = ['SQL & Joins', 'OOP']
export function complexityRows(sid: string, mine: LabRecord[]): ComplexityRow[] {
  return attendedRecs(mine).flatMap((r) => r.problems.filter((p) => p.solved && SUPPORTED[p.topic]).map((p): ComplexityRow => {
    const s = SUPPORTED[p.topic], ok = h01(sid, r.lab, p.pid, 'cx') < 0.8
    return { id: `${r.lab}-${p.pid}`, lab: short(r.title), problem: p.title, topic: p.topic, expected: s.expected, estimated: ok ? s.expected : s.worse, ok }
  })).reverse()
}
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)
function qualitySet(sid: string, recs: LabRecord[]): Record<string, number | null> {
  const att = recs.filter((r) => r.attended), probs = att.flatMap((r) => r.problems)
  const q = probs.filter((p) => p.quality !== null).map((p) => p.quality as number)
  if (!q.length) return {}
  const base = mean(q), off = (k: string, span = 11) => (h01(sid, 'q8', k) - 0.5) * 2 * span
  const attempted = probs.filter((p) => p.attempted)
  const cx = sid === 'class' ? null : complexityRows(sid, recs)
  const classCx = sid === 'class' ? 80 + off('cx', 4) : null
  return {
    correctness: Math.round(mean(attempted.map((p) => (p.solved ? 100 : p.credit * 100)))),
    readability: clamp(Math.round(base + off('read'))), maintainability: clamp(Math.round(base - 2 + off('maint'))), naming: clamp(Math.round(base + 3 + off('name'))),
    duplication: clamp(Math.round(100 - (7 + (100 - base) * 0.35 + off('dup', 4)))), runtime: clamp(Math.round(base - 4 + off('rt', 9))), memory: clamp(Math.round(base - 1 + off('mem', 9))),
    complexity: cx ? (cx.length ? Math.round((cx.filter((x) => x.ok).length / cx.length) * 100) : null) : Math.round(classCx ?? 80),
  }
}
export function qualityItems(sid: string, mine: LabRecord[], peers: LabRecord[]): QualityItem[] {
  const me = qualitySet(sid, mine), cl = qualitySet('class', peers)
  const get = (k: string) => ({ score: me[k] ?? null, cls: cl[k] ?? null })
  const hasAny = Object.keys(me).length > 0
  const item = (key: string, label: string, basis: QualityBasis, how: string, good: string, improve: string): QualityItem => ({ key, label, ...get(key), basis: hasAny ? ((get(key).score === null) ? 'unavailable' : basis) : 'unavailable', how, good, improve })
  return [
    item('correctness', 'Correctness', 'measured', 'Share of test cases passed on your final submission for each attempted problem.', 'Your final submissions pass most test cases, including hidden ones.', 'Run the edge cases first (empty input, one element, the largest size) before submitting.'),
    item('readability', 'Readability', 'estimated', 'Estimated from method length, nesting depth and line length. A static heuristic, not a review.', 'Short methods with clear flow make your code easy to follow.', 'Split long methods and flatten deep nesting with early returns.'),
    item('maintainability', 'Maintainability', 'estimated', 'Estimated from how many responsibilities each method carries and how coupled the pieces are.', 'Responsibilities are separated well, so changes stay local.', 'Move repeated or unrelated logic into small helper methods with one job each.'),
    item('naming', 'Naming conventions', 'estimated', 'Estimated from Java naming style (camelCase methods, descriptive identifiers) and name length.', 'Names describe intent, which helps reviewers.', 'Prefer descriptive names over single letters outside short loops.'),
    item('duplication', 'Code duplication', 'measured', 'Measured as the share of near-identical code blocks inside a submission. Higher score means less duplication.', 'Very little repeated code in your solutions.', 'Pull repeated blocks into one method and call it from each place.'),
    item('runtime', 'Runtime efficiency', 'measured', 'Measured by comparing your run time with the reference solution on the largest tests.', 'Your solutions run close to the reference on large inputs.', 'Check the loop structure on large inputs and avoid repeated scans of the same data.'),
    item('memory', 'Memory efficiency', 'measured', 'Measured by peak memory on the largest tests, compared with the reference solution.', 'Memory use stays modest on large inputs.', 'Reuse arrays where you can and avoid copying collections inside loops.'),
    item('complexity', 'Algorithmic complexity', 'estimated', 'Estimated by analysing loop and recursion structure. Only available for topics with a reference analysis, so it is not shown for SQL or object-design problems.', 'Your solutions match the expected complexity for each topic.', 'Compare each solution with the expected complexity below and look for avoidable nested loops.'),
  ]
}


/* ───────── teacher feedback ───────── */
export const TEACHER = 'Prof. Priya Rao'
export function labFeedback(sid: string, r: LabRecord): { text: string; date: string } | null {
  if (!r.attended || h01(sid, r.lab, 'fb') < 0.18) return null
  const g = agg([r]), weak = r.problems.filter((p) => !p.solved && p.attempted)[0], best = r.problems.slice().sort((a, b) => (b.quality ?? 0) - (a.quality ?? 0))[0]
  const open = g.completion >= 80 ? 'Strong session overall.' : g.completion >= 50 ? 'Good progress in this lab.' : 'A tough one, and I can see the effort.'
  const mid = best?.quality ? ` Your solution to ${best.title} was clean and well structured.` : ''
  const end = weak ? ` For next time, revisit ${weak.title}: ${weak.topic.toLowerCase()} questions reward testing small cases by hand before coding.` : ' Keep going at this pace.'
  const d = new Date(r.date + 'T00:00:00'); d.setDate(d.getDate() + 2)
  return { text: open + mid + end, date: iso(d) }
}
export function problemFeedback(sid: string, lab: string, p: ProblemRecord): string | null {
  if (!p.attempted) return null
  if (!p.solved) return 'Close. Trace your logic on the smallest failing case and compare it with the expected output line by line.'
  if ((p.quality ?? 100) < 66 && h01(sid, lab, p.pid, 'pfb') < 0.7) return 'Correct, but the method is doing too much. Try splitting it so each part has one job.'
  if (p.firstTry && h01(sid, lab, p.pid, 'pfb2') < 0.4) return 'Accepted on the first try. Nicely done.'
  return null
}
