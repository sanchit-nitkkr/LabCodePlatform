import { short } from '@/lib/analytics'
import { h01 } from '../../shared/hash'
import { ERROR_TEXT, TEST_LABELS, testLabel } from '../../sessions/mock/live-content'
import type { LabRecord, Outcome } from '../../students/types'
import type { Submission, SubmissionStatus, TestCaseResult } from '../types'
import { sourceFor } from './student-code'

/* MOCK DATA SOURCE. Submissions are generated deterministically from each student's lab records, with illustrative
   Java source for each problem. A backend replaces this with the student's stored submissions and judge output. */
const OUTCOME_STATUS: Record<Outcome, SubmissionStatus> = { WA: 'Wrong answer', CE: 'Compile error', RE: 'Runtime error', TLE: 'Time limit' }

function testResults(sid: string, lab: string, pid: string, tests: number, passed: number, label: (i: number) => string): TestCaseResult[] {
  const failN = Math.max(0, tests - passed)
  const order = Array.from({ length: tests }, (_, i) => i).sort((a, b) => h01(sid, lab, pid, 'tf', a) - h01(sid, lab, pid, 'tf', b))
  const failed = new Set(order.slice(0, failN))
  return Array.from({ length: tests }, (_, i) => ({ i, label: i < 3 ? label(i) : `Hidden test ${i + 1}`, hidden: i >= 3, pass: !failed.has(i) }))
}

/** Every attempt the student made, newest first. */
export function submissionsOf(sid: string, recs: LabRecord[]): Submission[] {
  const out: Submission[] = []
  for (const r of recs) if (r.attended) for (const [pi, p] of r.problems.entries()) {
    if (p.subs === 0) continue
    const [h, m] = (r.startTime || '10:00').split(':').map(Number)
    let t = h * 60 + m + 8 + pi * 25
    const gap = Math.max(2, p.mins / Math.max(1, p.subs))
    for (let k = 0; k < p.subs; k++) {
      const ok = p.solved && k === p.subs - 1
      const kind = ok ? 'AC' : p.fails[k]
      t += gap
      const ce = kind === 'CE'
      const failedN = ce ? 0 : Math.max(1, Math.round(p.tests * (0.1 + 0.5 * h01(sid, p.pid, r.lab, 'ft', k))))
      const passed = ok ? p.tests : ce ? 0 : p.tests - failedN
      const status: SubmissionStatus = ok ? 'Accepted' : OUTCOME_STATUS[kind as Outcome]
      out.push({
        id: `${r.lab}-${p.pid}-${k}`, at: `${r.date} ${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
        lab: short(r.title), labId: r.lab, pid: p.pid, problem: p.title, diff: p.diff, n: k + 1, status, passed, tests: p.tests,
        runtime: ce ? 0 : kind === 'TLE' ? 2000 + Math.round(h01(sid, p.pid, 'rt', k) * 300) : Math.round(40 + h01(sid, p.pid, r.lab, 'rt', k) * 160),
        source: sourceFor(p.pid, !ok),
        testResults: ce ? [] : testResults(sid, r.lab, p.pid, p.tests, passed, (i) => (TEST_LABELS[p.pid] ? testLabel(p.pid, i) : `Sample ${i + 1}`)),
        compileError: ce ? ERROR_TEXT.compile[(k + 1) % 3] : null,
      })
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
