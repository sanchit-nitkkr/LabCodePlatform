import { assessKey, poolKey } from '@/lib/analytics'
import { h01 } from '../../shared/hash'
import type { CompletedLab, LabRecord, Outcome, ProblemRecord, StudentSummary } from '../types'

/* MOCK DATA SOURCE. The roster, labs, problems and each lab's recorded class totals are real; per-student and per-problem
   detail is generated deterministically from them (same inputs, same output) and calibrated so every lab's average score
   and attendance match its recorded results. Nothing here is stored. A backend replaces this file with real records. */
const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n))
export const skillOf = (id: string) => 0.3 + 0.65 * h01(id, 'skill')
const aiPropOf = (id: string) => 0.12 + 0.75 * Math.pow(h01(id, 'aip'), 2)
const DIFF_ADJ = { Easy: 0.14, Medium: 0, Hard: -0.18 } as const
const BASE_MIN = { Easy: 7, Medium: 12, Hard: 20 } as const
const AI_W = { Easy: 0.5, Medium: 1, Hard: 1.6 } as const
/** Extra failed submissions a topic tends to cause. Hashing is deliberately the friction-heavy topic in this dataset. */
const FRICTION: Record<string, number> = { Hashing: 2.8, Graphs: 1.0, Trees: 0.8, Heaps: 0.9, Recursion: 0.7, 'Stacks & Queues': 0.5, Sorting: 0.6, 'SQL & Joins': 0.6 }
const frictionOf = (t: string) => FRICTION[t] ?? 0.3
const failKind = (u: number): Outcome => (u < 0.56 ? 'WA' : u < 0.74 ? 'CE' : u < 0.88 ? 'RE' : 'TLE')

function genProblems(sid: string, lab: CompletedLab, idx: number, o: number): { probs: ProblemRecord[]; score: number } {
  const skill = skillOf(sid), ai = aiPropOf(sid)
  const probs = lab.problems.map((p): ProblemRecord => {
    const f = frictionOf(p.topic)
    const pSolve = clamp(0.62 + o + DIFF_ADJ[p.difficulty] + (skill - 0.62) * 0.95, 0.03, 0.98)
    const solved = h01(sid, lab.id, p.id, 'u') < pSolve
    const attempted = solved || h01(sid, lab.id, p.id, 'att') < 0.82
    const nf = attempted ? Math.floor(h01(sid, lab.id, p.id, 'nf') * (0.55 + (1 - skill) * 1.7 + f * 0.95)) : 0
    const nFail = solved ? nf : attempted ? Math.max(1, nf) : 0
    const fails = Array.from({ length: nFail }, (_, k) => failKind(h01(sid, p.id, lab.id, 'k', k)))
    const mins = !attempted ? 0 : solved ? BASE_MIN[p.difficulty] * (1.5 - skill) * (0.7 + 0.6 * h01(sid, lab.id, p.id, 'm')) * (1.4 - 0.12 * idx) + nFail * 0.8 : 12 + h01(sid, lab.id, p.id, 'um') * 20
    const credit = solved ? 1 : attempted ? 0.05 + 0.3 * h01(sid, lab.id, p.id, 'cr') : 0
    const quality = solved ? clamp(52 + skill * 34 + (h01(sid, lab.id, p.id, 'q') - 0.5) * 18 - (p.difficulty === 'Hard' ? 3 : 0) + idx * 0.8, 30, 98) : null
    const nAi = attempted ? Math.min(lab.aiLimit || 3, Math.floor(h01(sid, lab.id, p.id, 'ai') * (ai * AI_W[p.difficulty] * 3.2 * (0.8 + 0.14 * idx) + 0.4))) : 0
    return { pid: p.id, title: p.title, topic: p.topic, diff: p.difficulty, marks: p.marks, tests: p.tests, attempted, solved, firstTry: solved && nFail === 0, fails, subs: nFail + (solved ? 1 : 0), mins, quality, ai: nAi, credit }
  })
  const total = probs.reduce((a, p) => a + p.marks, 0) || 1
  return { probs, score: (probs.reduce((a, p) => a + p.marks * p.credit, 0) / total) * 100 }
}

/** One record per enrolled student per completed lab, in lab order. Absent students get an empty `problems` list. */
export function generateLabRecords(studentList: StudentSummary[], labList: CompletedLab[]): LabRecord[] {
  const students = new Map(studentList.map((s) => [s.id, s]))
  const sorted = labList.slice().sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
  // Position of each assessment inside its cohort pool; later labs are slightly faster and cleaner.
  const idxOf = new Map<string, number>(), poolSize = new Map<string, number>()
  for (const l of sorted) {
    const key = assessKey(l)
    if (idxOf.has(key)) continue
    const pk = poolKey(l), n = poolSize.get(pk) ?? 0
    idxOf.set(key, n); poolSize.set(pk, n + 1)
  }
  const recs: LabRecord[] = []
  for (const lab of sorted) {
    const idx = idxOf.get(assessKey(lab)) ?? 0
    const people = lab.participantIds.map((id) => students.get(id)).filter((x): x is StudentSummary => !!x)
    if (!people.length) continue
    // Attendance: the least reliable students (by a stable draw) are the absentees, so the headcount matches the recorded rate exactly.
    const order = people.slice().sort((a, b) => h01(a.id, lab.id, 'att') + (1 - h01(a.id, 'rel')) * 0.35 - (h01(b.id, lab.id, 'att') + (1 - h01(b.id, 'rel')) * 0.35))
    const here = new Set(order.slice(0, Math.round((lab.results.attendance / 100) * people.length)).map((s) => s.id))
    // Calibrate the solve probability offset so the class mean score equals the recorded average.
    let lo = -0.7, hi = 0.7
    const mean = (o: number) => { const a = people.filter((p) => here.has(p.id)); return a.length ? a.reduce((s, p) => s + genProblems(p.id, lab, idx, o).score, 0) / a.length : 0 }
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (mean(mid) < lab.results.score) lo = mid; else hi = mid }
    const o = (lo + hi) / 2
    for (const p of people) {
      const att = here.has(p.id)
      const g = att ? genProblems(p.id, lab, idx, o) : null
      recs.push({ sid: p.id, lab: lab.id, key: assessKey(lab), title: lab.title, subject: lab.subject, branch: lab.branch, semester: lab.semester, group: lab.group, year: lab.academicYear, date: lab.date, startTime: lab.startTime, attended: att, score: g ? Math.round(g.score) : 0, problems: g?.probs ?? [] })
    }
  }
  return recs
}
