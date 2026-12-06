import { todayStr } from '@/lib/session-types'
import { getStudents } from '../students/api'
import { findSession, findSessions, secondsUntil } from './repository'
import type { LiveMonitoringResponse, LiveProblem, LiveRosterEntry, LiveSessionInfo, Session, SessionDetailsResponse } from './types'

/** GET /sessions: every session ordered by date and start time. */
export async function getSessions(): Promise<Session[]> {
  return findSessions()
}
/** GET /sessions/:code. Null when the code does not exist. */
export async function getSession(code: string): Promise<Session | null> {
  return findSession(code)
}
/** GET /sessions/:code/details. Null when the code does not exist. */
export async function getSessionDetails(code: string): Promise<SessionDetailsResponse | null> {
  const [session, students] = await Promise.all([findSession(code), getStudents()])
  if (!session) return null
  const ids = new Set(session.participantIds)
  return { session, participants: students.filter((s) => ids.has(s.id)), startsInSec: secondsUntil(session.date, session.startTime) }
}

/** GET /sessions/live: the live sessions that run one problem set (for example two groups of one lab), or the next upcoming session. */
export async function getLiveMonitoring(): Promise<LiveMonitoringResponse> {
  const [sessions, students] = await Promise.all([findSessions(), getStudents()])
  const live = sessions.filter((s) => s.status === 'Live')
  if (!live.length) {
    const next = sessions.filter((s) => s.status === 'Upcoming').sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))[0]
    return { status: 'idle', next: next ? { code: next.id, title: next.title, when: `${next.date === todayStr() ? 'today' : next.date} at ${next.startTime}` } : null }
  }
  const key = (s: Session) => s.problems.map((p) => p.id).join(',')
  const group = live.filter((s) => key(s) === key(live[0])).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
  const byId = new Map(students.map((s) => [s.id, s]))
  const roster: LiveRosterEntry[] = group.flatMap((s) => s.participantIds.map((id) => byId.get(id)).filter((x) => !!x).map((x) => ({ id: x.id, name: x.name, roll: x.rollNo, group: x.group, session: s.id })))
  const problems: LiveProblem[] = group[0].problems.map((p) => ({ code: p.id, title: p.title, difficulty: p.difficulty, topic: p.topic, tests: p.tests, marks: p.marks }))
  const info: LiveSessionInfo[] = group.map((s) => ({ code: s.id, title: s.title, subject: s.subject, branch: s.branch, semester: s.semester, group: s.group, startTime: s.startTime, endTime: s.endTime, durationMin: s.durationMin, remainingSec: s.telemetry?.remainingSec ?? s.durationMin * 60, autoSubmit: s.settings.autoSubmit, aiLimit: s.settings.aiLimit }))
  return { status: 'live', sessions: info, problems, roster }
}
