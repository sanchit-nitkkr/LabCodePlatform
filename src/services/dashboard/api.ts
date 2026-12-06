import { todayStr } from '@/lib/session-types'
import { getStudents } from '../students/api'
import { findSessions, secondsUntil } from '../sessions/repository'
import { classStats, stuStats, warmSim } from '../sessions/mock/live-sim'
import type { LiveProblem } from '../sessions/types'
import { ACTIVITY, FILTERS, HARD, NOTIFICATIONS, SUPPORT, TRENDS } from './mock'
import type { CompletedSessionItem, DashboardOverview, Notification, PulseTile, UpcomingSessionItem } from './types'

/** GET /dashboard/overview: the Data Structures Lab cohort (MCA, Semester 2) plus class-wide analytics. */
export async function getDashboardOverview(): Promise<DashboardOverview> {
  const [all, students] = await Promise.all([findSessions(), getStudents()])
  const ds = all.filter((s) => s.subject === 'Data Structures Lab' && s.branch === 'MCA' && s.semester === 'Semester 2')
  const today = todayStr()
  const live = ds.find((s) => s.status === 'Live') ?? null
  const upcoming: UpcomingSessionItem[] = ds.filter((s) => s.status === 'Upcoming').sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)).slice(0, 4)
    .map((s) => ({ id: s.id, date: s.date, day: s.date === today ? 'Today' : new Date(s.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' }), start: s.startTime, end: s.endTime, title: s.title, group: s.group, problems: s.problems.map((p) => p.title), inSec: secondsUntil(s.date, s.startTime) }))
  const completed: CompletedSessionItem[] = ds.filter((s) => s.status === 'Completed' && s.results).sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime)).slice(0, 4)
    .map((s) => ({ id: s.id, title: s.title, group: s.group, date: s.date, score: s.results!.score, attendance: s.results!.attendance, completion: s.results!.completion, submissions: s.results!.submissions }))
  const base = { upcoming, completed, trends: TRENDS, filters: FILTERS, supportList: SUPPORT, hardProblems: HARD, activity: ACTIVITY }
  if (!live) return { ...base, live: null, pulse: [] }

  // Live counters come from the same simulation the monitoring page starts from, so the two screens agree.
  const byId = new Map(students.map((x) => [x.id, x]))
  const roster = live.participantIds.map((id) => byId.get(id)).filter((x) => !!x).map((x) => ({ id: x.id, name: x.name, roll: x.rollNo, group: x.group, session: live.id }))
  const problems: LiveProblem[] = live.problems.map((p) => ({ code: p.id, title: p.title, difficulty: p.difficulty, topic: p.topic, tests: p.tests, marks: p.marks }))
  const sim = warmSim(roster, problems)
  const c = classStats(sim, sim.students, problems)
  const liveView = { ...live, telemetry: { online: c.online, submissions: c.submissions, awaitingReview: c.review, completion: c.completion, remainingSec: live.telemetry?.remainingSec ?? live.durationMin * 60 } }
  const flagged = new Set(sim.reviews.filter((r) => r.status === 'Open' || r.status === 'In review').map((r) => r.sid))
  const pulse: PulseTile[] = sim.students.map((s) => {
    const st = stuStats(s, problems, sim.t), cur = st.current >= 0 ? s.cells[st.current] : null
    const state = !s.online ? 'offline' : cur && (cur.kinds.length >= 3 || (cur.st === 'W' && cur.kinds.length >= 2)) ? 'struggling' : st.solved > 0 ? 'solved' : st.attempted > 0 ? 'attempting' : 'idle'
    return { s: state, name: s.name, review: flagged.has(s.id) }
  })
  return { ...base, live: liveView, pulse }
}

/** GET /notifications: newest first. */
export async function getNotifications(): Promise<Notification[]> {
  return NOTIFICATIONS
}
