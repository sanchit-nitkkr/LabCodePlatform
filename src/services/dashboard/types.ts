import type { Diff } from '../shared/types'
import type { Session } from '../sessions/types'

export type GroupId = 'G1' | 'G2'
export type TrendMetric = 'score' | 'accuracy' | 'completion' | 'attendance' | 'ai'
export type PulseState = 'solved' | 'attempting' | 'struggling' | 'idle' | 'offline'
export type ActivityKind = 'accepted' | 'review' | 'ai' | 'error' | 'join' | 'done'

/** One student in the live class map. */
export type PulseTile = { s: PulseState; name: string; review?: boolean }
export type UpcomingSessionItem = { id: string; date: string; day: string; start: string; end: string; title: string; group: string; problems: string[]; inSec: number }
export type CompletedSessionItem = { id: string; title: string; group: string; date: string; score: number; attendance: number; completion: number; submissions: number }

export type TrendLab = { id: number; short: string; name: string }
/** Per-lab values (one entry per `labs` item) for each group. Percentages are 0-100. */
export type DashboardTrends = { labs: TrendLab[]; series: Record<GroupId, Record<TrendMetric, number[]>>; enrolled: Record<GroupId, number> }
export type SupportStudent = { id: string; name: string; group: string; roll: string; reason: string; metric: string; tone: 'err' | 'warn' | 'ai'; trend: number[]; color: string }
export type HardProblem = { id: string; title: string; diff: Diff; acc: number; attempts: number; fail: string }
export type ActivityItem = { k: ActivityKind; who: string; what: string; ref?: string; t: string }
export type DashboardFilters = { semesters: string[]; subjects: string[]; groups: string[] }

/** GET /dashboard/overview */
export type DashboardOverview = {
  /** The live session for the dashboard cohort, or null. */
  live: Session | null
  upcoming: UpcomingSessionItem[]
  completed: CompletedSessionItem[]
  /** One tile per enrolled student while a session is live, otherwise empty. */
  pulse: PulseTile[]
  trends: DashboardTrends
  filters: DashboardFilters
  supportList: SupportStudent[]
  hardProblems: HardProblem[]
  activity: ActivityItem[]
}

export type NotificationTone = 'warn' | 'brand' | 'ok' | 'ai'
/** GET /notifications */
export type Notification = { title: string; detail: string; ago: string; tone: NotificationTone }
