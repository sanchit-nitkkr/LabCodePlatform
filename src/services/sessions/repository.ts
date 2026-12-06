import type { LabSession as SDoc } from '@/payload-types'
import { ANON, payloadClient } from '../shared/request'
import { toMin } from '@/lib/session-validation'
import { DEFAULT_SETTINGS } from '@/lib/session-types'
import type { Session, SessionProblem } from './types'

/* Data source for lab sessions: the Payload `lab-sessions` collection (seeded). Only api.ts calls this. */
type ProblemSummaries = Map<string, SessionProblem & { status: string; payloadId: string }>
const problemSummaries = async (): Promise<ProblemSummaries> => {
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'problems', ...ANON, depth: 0, pagination: false, select: { code: true, title: true, difficulty: true, topic: true, marks: true, status: true, tests: true, stats: true } })
  return new Map(docs.map((d) => [d.id, { id: d.code ?? d.id, payloadId: d.id, title: d.title, marks: d.marks, difficulty: d.difficulty, topic: d.topic, status: d.status, acceptance: d.stats?.acceptance ?? null, solveMin: d.stats?.solveMin ?? null, tests: d.tests?.length ?? 0 }]))
}
const durationOf = (s?: string | null, e?: string | null) => { const a = toMin(s ?? ''), b = toMin(e ?? ''); return a !== null && b !== null && b > a ? b - a : 0 }
const toSession = (d: SDoc, ps: ProblemSummaries): Session => {
  const problems = (d.problems ?? []).map((r) => { const id = typeof r.problem === 'string' ? r.problem : r.problem.id; const p = ps.get(id); return p ? { ...p, marks: r.marks } : null }).filter(Boolean) as SessionProblem[]
  const st = d.settings
  return {
    id: d.code ?? d.id, title: d.title, subject: d.subject, teacher: d.teacher, date: d.date ?? '', startTime: d.startTime ?? '', endTime: d.endTime ?? '',
    academicYear: d.academicYear, branch: d.branch, semester: d.semester, group: d.group, status: d.status,
    participantIds: (d.participants ?? []).map((p) => (typeof p === 'string' ? p : p.id)), problems, totalMarks: problems.reduce((a, p) => a + p.marks, 0), durationMin: durationOf(d.startTime, d.endTime),
    settings: { lateRule: st?.lateRule ?? DEFAULT_SETTINGS.lateRule, autoSubmit: st?.autoSubmit ?? true, ai: st?.ai ?? 'problem', aiLimit: st?.aiLimit ?? 3, results: st?.results ?? 'immediate', showLeaderboard: st?.showLeaderboard ?? false, lockLanguages: st?.lockLanguages ?? true },
    results: d.results?.attendance != null ? { attendance: d.results.attendance ?? 0, score: d.results.score ?? 0, accuracy: d.results.accuracy ?? 0, completion: d.results.completion ?? 0, submissions: d.results.submissions ?? 0, accepted: d.results.accepted ?? 0, aiRate: d.results.aiRate ?? 0 } : null,
    telemetry: d.telemetry?.online != null ? { online: d.telemetry.online ?? 0, submissions: d.telemetry.submissions ?? 0, awaitingReview: d.telemetry.awaitingReview ?? 0, completion: d.telemetry.completion ?? 0, remainingSec: d.telemetry.remainingSec ?? 0 } : null,
    cancelReason: d.cancelReason ?? '', history: (d.history ?? []).map((h) => ({ event: h.event ?? '', at: h.at ?? '', note: h.note ?? '' })), createdAt: d.createdAt,
  }
}

export async function findSessions(): Promise<Session[]> {
  const payload = await payloadClient()
  const [{ docs }, ps] = await Promise.all([payload.find({ collection: 'lab-sessions', ...ANON, depth: 0, pagination: false, sort: ['date', 'startTime'] }), problemSummaries()])
  return docs.map((d) => toSession(d, ps))
}
export async function findSession(code: string): Promise<Session | null> {
  const payload = await payloadClient()
  const [{ docs }, ps] = await Promise.all([payload.find({ collection: 'lab-sessions', ...ANON, depth: 0, limit: 1, where: { code: { equals: code } } }), problemSummaries()])
  return docs[0] ? toSession(docs[0], ps) : null
}
export async function findLiveBanner(): Promise<{ docs: SDoc[] }> {
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'lab-sessions', ...ANON, depth: 0, limit: 10, where: { status: { equals: 'Live' } }, select: { code: true, title: true, group: true, telemetry: true, startTime: true, endTime: true } })
  return { docs: docs as SDoc[] }
}
/** Seconds from now until a session's scheduled start (0 once it has passed). */
export const secondsUntil = (date: string, start: string) => { const m = toMin(start); if (!date || m === null) return 0; const t = new Date(date + 'T00:00:00'); t.setMinutes(m); return Math.max(0, Math.round((t.getTime() - Date.now()) / 1000)) }
