import { cache } from 'react'
import { buildDataset } from '@/lib/analytics'
import { todayStr } from '@/lib/session-types'
import { getCourseCatalog } from '../courses/api'
import { findSessions, secondsUntil } from '../sessions/repository'
import { findActiveStudents } from './repository'
import { activityGrid, complexityRows, labFeedback, problemFeedback, qualityItems, TEACHER, UNSUPPORTED_TOPICS } from './mock/detail'
import { aiRequestsOf } from './mock/ai-requests'
import { generateLabRecords } from './mock/performance'
import type {
  AnalyticsData, CompletedLab, LabRecord, StudentActivityResponse, StudentAiRequestsResponse, StudentCodeQualityResponse, StudentFeedbackResponse, StudentSession, StudentSummary, StudentWorkspace,
} from './types'

/** The prototype has no login, so requests without a roll (or with an unknown one) resolve to this student. */
const DEFAULT_ROLL = '24MCA212'

/** GET /students: active students ordered by roll number. */
export async function getStudents(): Promise<StudentSummary[]> {
  return findActiveStudents()
}

const loadAnalytics = cache(async (): Promise<AnalyticsData> => {
  const [sessions, students] = await Promise.all([findSessions(), findActiveStudents()])
  const labs: CompletedLab[] = sessions.filter((s) => s.status === 'Completed' && s.results).map((s) => ({
    id: s.id, title: s.title, subject: s.subject, date: s.date, startTime: s.startTime || '10:00', branch: s.branch, semester: s.semester, group: s.group, academicYear: s.academicYear,
    participantIds: s.participantIds, results: s.results!, aiLimit: s.settings.aiLimit || 3,
    problems: s.problems.map((p) => ({ id: p.id, title: p.title, topic: p.topic, difficulty: p.difficulty, marks: p.marks, tests: p.tests })),
  }))
  return { students, labs, records: generateLabRecords(students, labs), today: todayStr() }
})

/** GET /analytics/labs: the roster, every completed lab and each student's per-lab records. */
export async function getLabAnalytics(): Promise<AnalyticsData> {
  return loadAnalytics()
}

const pickStudent = (students: StudentSummary[], roll?: string) => students.find((s) => s.rollNo === roll) ?? students.find((s) => s.rollNo === DEFAULT_ROLL) ?? students[0]

/** Everything the student-detail endpoints share: the student, their records and their class peers. */
async function studentContext(roll?: string) {
  const data = await loadAnalytics()
  const me = pickStudent(data.students, roll)
  const ds = buildDataset(data.students, data.labs, data.records)
  const mine: LabRecord[] = (ds.bySid.get(me.id) ?? []).slice().sort((a, b) => a.date.localeCompare(b.date))
  const rk = ds.ranks.get(me.id), pool = ds.pools.find((p) => p.key === rk?.pool)
  const keys = new Set(pool?.assessments.map((x) => x.key))
  const peers = ds.recs.filter((r) => keys.has(r.key))
  return { data, me, mine, peers }
}

/** GET /students/:roll/workspace. Unknown rolls fall back to the default student. */
export async function getStudentWorkspace(roll?: string): Promise<StudentWorkspace> {
  const [data, all, catalog] = await Promise.all([loadAnalytics(), findSessions(), getCourseCatalog()])
  const me = pickStudent(data.students, roll)
  // Only this student's sessions travel to the browser. Rosters are kept for the live one, which the progress view needs.
  const sessions = all.filter((s) => s.participantIds.includes(me.id)).map((s): StudentSession => ({ ...s, participantIds: s.status === 'Live' ? s.participantIds : [], history: s.status === 'Cancelled' ? s.history : [], inSec: secondsUntil(s.date, s.startTime) }))
  return { data, roll: me.rollNo, sessions, catalog }
}

/** GET /students/:roll/records: one student's lab records, oldest first. Unknown rolls resolve to the default student. */
export async function getStudentRecords(roll?: string): Promise<{ student: StudentSummary; records: LabRecord[] }> {
  const { me, mine } = await studentContext(roll)
  return { student: me, records: mine }
}

/** GET /students/:roll/activity */
export async function getStudentActivity(roll?: string): Promise<StudentActivityResponse> {
  const { data, me, mine } = await studentContext(roll)
  return { roll: me.rollNo, weeks: activityGrid(me.id, mine, data.today) }
}

/** GET /students/:roll/code-quality */
export async function getStudentCodeQuality(roll?: string): Promise<StudentCodeQualityResponse> {
  const { me, mine, peers } = await studentContext(roll)
  return { roll: me.rollNo, items: qualityItems(me.id, mine, peers), complexity: complexityRows(me.id, mine), unsupportedTopics: UNSUPPORTED_TOPICS }
}

/** GET /students/:roll/ai-requests */
export async function getStudentAiRequests(roll?: string): Promise<StudentAiRequestsResponse> {
  const { me, mine } = await studentContext(roll)
  return { roll: me.rollNo, requests: aiRequestsOf(me.id, mine) }
}

/** GET /students/:roll/feedback */
export async function getStudentFeedback(roll?: string): Promise<StudentFeedbackResponse> {
  const { me, mine } = await studentContext(roll)
  const labs: StudentFeedbackResponse['labs'] = [], problems: StudentFeedbackResponse['problems'] = []
  for (const r of mine) {
    const fb = labFeedback(me.id, r)
    if (fb) labs.push({ labId: r.lab, ...fb })
    for (const p of r.problems) { const text = problemFeedback(me.id, r.lab, p); if (text) problems.push({ labId: r.lab, pid: p.pid, text }) }
  }
  return { roll: me.rollNo, author: TEACHER, labs, problems }
}
