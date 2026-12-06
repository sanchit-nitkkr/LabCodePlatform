import type { ActionResult, Diff } from '../shared/types'
import type { StudentSummary } from '../students/types'

/* Lab sessions. `id` is the public code (e.g. LS-233). Times are HH:mm, dates are YYYY-MM-DD. */
export type SessionStatus = 'Draft' | 'Upcoming' | 'Live' | 'Completed' | 'Cancelled'
export type SessionSettings = { lateRule: string; autoSubmit: boolean; ai: string; aiLimit: number; results: string; showLeaderboard: boolean; lockLanguages: boolean }
export type SessionProblem = { id: string; title: string; marks: number; difficulty: Diff; topic: string; acceptance: number | null; solveMin: number | null; tests: number }
/** Class totals recorded when a session ends. Percentages are 0-100. */
export type SessionResults = { attendance: number; score: number; accuracy: number; completion: number; submissions: number; accepted: number; aiRate: number }
/** Live counters, present only while (or after) a session runs. */
export type SessionTelemetry = { online: number; submissions: number; awaitingReview: number; completion: number; remainingSec: number }
export type SessionHistoryEntry = { event: string; at: string; note: string }

/** GET /sessions and GET /sessions/:code */
export type Session = {
  id: string; title: string; subject: string; teacher: string; date: string; startTime: string; endTime: string
  academicYear: string; branch: string; semester: string; group: string; status: SessionStatus
  /** Student ids enrolled in the session. */
  participantIds: string[]; problems: SessionProblem[]; totalMarks: number; durationMin: number
  settings: SessionSettings
  /** Null until the session has ended. */
  results: SessionResults | null
  /** Null until the session has started. */
  telemetry: SessionTelemetry | null
  cancelReason: string; history: SessionHistoryEntry[]
  /** ISO timestamp. */
  createdAt: string
}

/** GET /sessions/:code/details: the session, its enrolled students and the seconds until it starts. */
export type SessionDetailsResponse = { session: Session; participants: StudentSummary[]; startsInSec: number }

/** POST /sessions and PUT /sessions/:code. `code` is absent when creating. */
export type SaveSessionRequest = {
  code?: string; title: string; subject: string; teacher: string; date: string; startTime: string; endTime: string
  academicYear: string; branch: string; semester: string; group: string
  participantIds: string[]; problems: { code: string; marks: number }[]; settings: SessionSettings
  /** 'save' keeps the session's current status (editing an upcoming session). */
  intent: 'draft' | 'schedule' | 'start' | 'save'
}
export type SessionResult = ActionResult<{ code: string; message?: string }>

/** GET /sessions/live/banner: the live session shown in the top bar. */
export type LiveBanner = { code: string; title: string; group: string; remainingSec: number } | null
export type LiveBannerResponse = { live: LiveBanner; count: number }

/** One live session in the monitoring view. */
export type LiveSessionInfo = {
  code: string; title: string; subject: string; branch: string; semester: string; group: string; startTime: string; endTime: string
  durationMin: number; remainingSec: number; autoSubmit: boolean; aiLimit: number
}
export type LiveProblem = { code: string; title: string; difficulty: Diff; topic: string; tests: number; marks: number }
export type LiveRosterEntry = { id: string; name: string; roll: string; group: string; session: string }
export type NextSession = { code: string; title: string; when: string }
/** GET /sessions/live: sessions sharing one problem set are monitored together. */
export type LiveMonitoringResponse =
  | { status: 'live'; sessions: LiveSessionInfo[]; problems: LiveProblem[]; roster: LiveRosterEntry[] }
  | { status: 'idle'; next: NextSession | null }

/** POST /sessions/live/extend */
export type ExtendSessionsRequest = { code: string; minutes: number; remainingSec: number }[]
/** POST /sessions/live/end: the final classroom numbers become the session's recorded results. */
export type EndLiveSessionsRequest = { code: string; enrolled: number; joined: number; submissions: number; accepted: number; completion: number; score: number; accuracy: number; aiRate: number }[]
export type MonitoringResult = ActionResult<{ message: string }>
