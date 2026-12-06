import type { CourseCatalog } from '../courses/types'
import type { Session, SessionResults } from '../sessions/types'
import type { Diff } from '../shared/types'

/** GET /students */
export type StudentSummary = { id: string; name: string; rollNo: string; branch: string; semester: string; group: string; academicYear: string }

/* ───────── lab analytics ───────── */
export type Outcome = 'WA' | 'CE' | 'RE' | 'TLE'

/** A completed lab with its recorded class totals. */
export type CompletedLab = {
  id: string; title: string; subject: string; date: string; startTime: string; branch: string; semester: string; group: string; academicYear: string
  participantIds: string[]; problems: { id: string; title: string; topic: string; difficulty: Diff; marks: number; tests: number }[]; results: SessionResults; aiLimit: number
}
/** One student's work on one problem in one lab. */
export type ProblemRecord = {
  pid: string; title: string; topic: string; diff: Diff; marks: number; tests: number
  attempted: boolean; solved: boolean; firstTry: boolean
  /** Outcome of each failed submission, in order. */
  fails: Outcome[]
  subs: number; mins: number
  /** Estimated code quality 0-100, or null when the problem was not solved. */
  quality: number | null
  /** AI assistant requests recorded for this problem. */
  ai: number
  /** Share of the marks earned, 0-1. */
  credit: number
}
/** One student's participation in one lab. `problems` is empty when the student was absent. */
export type LabRecord = {
  sid: string; lab: string; key: string; title: string; subject: string; branch: string; semester: string; group: string; year: string; date: string; startTime: string
  attended: boolean; score: number; problems: ProblemRecord[]
}
/** GET /analytics/labs: the roster, completed labs and every student's per-lab records. */
export type AnalyticsData = { students: StudentSummary[]; labs: CompletedLab[]; records: LabRecord[]; today: string }

/* ───────── student workspace ───────── */
export type StudentSession = Session & { inSec: number }
/** GET /students/:roll/workspace. Only the student's own sessions are included; rosters only for the live one. */
export type StudentWorkspace = { data: AnalyticsData; roll: string; sessions: StudentSession[]; catalog: CourseCatalog }

/** One day in the activity heatmap. */
export type ActivityDay = { date: string; n: number; lab: number; practice: number; future: boolean }
/** GET /students/:roll/activity: weeks of seven days, Monday first. */
export type StudentActivityResponse = { roll: string; weeks: ActivityDay[][] }

export type QualityBasis = 'measured' | 'estimated' | 'unavailable'
export type QualityItem = { key: string; label: string; score: number | null; cls: number | null; basis: QualityBasis; how: string; good: string; improve: string }
export type ComplexityRow = { id: string; lab: string; problem: string; topic: string; expected: string; estimated: string; ok: boolean }
/** GET /students/:roll/code-quality */
export type StudentCodeQualityResponse = { roll: string; items: QualityItem[]; complexity: ComplexityRow[]; unsupportedTopics: string[] }

export type AiRequestType = 'Conceptual hint' | 'Debugging help'
export type AiRequest = { id: string; at: string; lab: string; labId: string; problem: string; diff: Diff; type: AiRequestType; prompt: string }
/** GET /students/:roll/ai-requests: recorded assistant requests, newest first. */
export type StudentAiRequestsResponse = { roll: string; requests: AiRequest[] }

export type LabFeedback = { labId: string; text: string; date: string }
export type ProblemFeedback = { labId: string; pid: string; text: string }
/** GET /students/:roll/feedback: teacher feedback on completed labs. Labs and problems without feedback are omitted. */
export type StudentFeedbackResponse = { roll: string; author: string; labs: LabFeedback[]; problems: ProblemFeedback[] }
