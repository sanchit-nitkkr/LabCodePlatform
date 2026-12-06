'use server'
import { getPayloadClient } from '@/lib/payload'
import { arr, bool, num, oneOf, rec, str, strArr, toErrors } from '@/lib/action-utils'
import { toMin, validateTiming } from '@/lib/session-validation'
import { todayStr } from '@/lib/session-types'
import type { LabSession as SDoc } from '@/payload-types'
import { COURSE_CATALOG as C } from '../courses/data'
import { findLiveBanner } from './repository'
import type { EndLiveSessionsRequest, ExtendSessionsRequest, LiveBannerResponse, MonitoringResult, SaveSessionRequest, SessionResult } from './types'

type R = SessionResult
// Server-side, after validation. The prototype has no teacher login yet, so writes use trusted (override) access.
const SYS = { overrideAccess: true } as const
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
const addDays = (s: string, n: number) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const find = async (code: string) => { const p = await getPayloadClient(); const { docs } = await p.find({ collection: 'lab-sessions', ...SYS, depth: 0, limit: 1, where: { code: { equals: str(code, 20) } } }); return { payload: p, doc: docs[0] as SDoc | undefined } }
const fail = (e: unknown): R => { const r = toErrors(e); return { ok: false, errors: r.errors, message: r.message } }
const noSession: R = { ok: false, errors: { _form: 'This session no longer exists.' } }

function sanitize(input: unknown): SaveSessionRequest {
  const i = rec(input), s = rec(i.settings)
  return {
    code: str(i.code, 20) || undefined, title: str(i.title, 140).trim(), subject: oneOf(i.subject, C.subjects, C.subjects[0]), teacher: oneOf(i.teacher, C.teachers, C.teachers[0]),
    date: str(i.date, 10), startTime: str(i.startTime, 5), endTime: str(i.endTime, 5),
    academicYear: oneOf(i.academicYear, C.academicYears, C.academicYears[0]), branch: oneOf(i.branch, C.branches, C.branches[0]), semester: oneOf(i.semester, C.semesters, C.semesters[1]), group: oneOf(i.group, C.groups, C.groups[0]),
    participantIds: [...new Set(strArr(i.participantIds, 300, 64))],
    problems: arr(i.problems, 30).map((x) => { const p = rec(x); return { code: str(p.code, 20), marks: num(p.marks) } }),
    settings: {
      lateRule: oneOf(s.lateRule, C.lateRules.map((x) => x.v), 'grace10'), autoSubmit: bool(s.autoSubmit, true), ai: oneOf(s.ai, C.sessionAiModes.map((x) => x.v), 'problem'),
      aiLimit: Math.min(20, Math.max(1, Math.round(num(s.aiLimit, 3)))), results: oneOf(s.results, C.resultVisibility.map((x) => x.v), 'immediate'), showLeaderboard: bool(s.showLeaderboard), lockLanguages: bool(s.lockLanguages, true),
    },
    intent: oneOf(i.intent, ['draft', 'schedule', 'start', 'save'] as const, 'draft') as SaveSessionRequest['intent'],
  }
}

export async function saveSession(input: SaveSessionRequest): Promise<R> {
  const i = sanitize(input)
  const payload = await getPayloadClient()
  const existing = i.code ? (await find(i.code)).doc : undefined
  if (i.code && !existing) return noSession
  if (existing && existing.status !== 'Draft' && existing.status !== 'Upcoming') return { ok: false, errors: { _form: `A ${existing.status.toLowerCase()} session can’t be edited.` } }
  const errors: Record<string, string> = {}
  if (i.title.length < 3) errors.title = 'Give the session a title (3+ characters).'
  const draft = i.intent === 'draft'
  const today = todayStr()
  let { date, startTime, endTime } = i
  if (i.intent === 'start') {
    const dur = toMin(endTime) !== null && toMin(startTime) !== null && toMin(endTime)! - toMin(startTime)! >= 15 ? toMin(endTime)! - toMin(startTime)! : 120
    const s = nowMin(); date = today; startTime = hhmm(s); endTime = hhmm(Math.min(s + dur, 23 * 60 + 59))
    if (toMin(endTime)! - s < 15) errors.endTime = 'Too close to midnight to start now. Schedule it for tomorrow instead.'
  }
  if (draft) {
    if (date || startTime || endTime) { const t = validateTiming({ date, startTime, endTime }, today, { allowPast: true }); for (const k of Object.keys(t)) if (date || k !== 'date') { if ((k === 'date' && date) || (k === 'startTime' && startTime) || (k === 'endTime' && endTime)) errors[k] = t[k] } }
  } else {
    Object.assign(errors, i.intent === 'start' ? validateTiming({ date, startTime, endTime }, today, { allowPast: true }) : validateTiming({ date, startTime, endTime }, today))
    if (i.intent !== 'start' && date === today && !errors.startTime && toMin(startTime)! < nowMin()) errors.startTime = 'This start time has already passed today.'
    if (!i.participantIds.length) errors.participants = 'Select at least one participant.'
    if (!i.problems.length) errors.problems = 'Assign at least one problem.'
    i.problems.forEach((p) => { if (!Number.isInteger(p.marks) || p.marks < 1 || p.marks > 100) errors[`marks-${p.code}`] = 'Marks must be 1–100.' })
  }
  if (Object.keys(errors).length) return { ok: false, errors }

  const { docs: probs } = i.problems.length ? await payload.find({ collection: 'problems', ...SYS, depth: 0, pagination: false, where: { code: { in: i.problems.map((p) => p.code) } }, select: { code: true } }) : { docs: [] }
  const byCode = new Map(probs.map((p) => [p.code, p.id]))
  const missing = i.problems.find((p) => !byCode.has(p.code))
  if (missing) return { ok: false, errors: { problems: `Problem ${missing.code} no longer exists.` } }
  const status = i.intent === 'draft' ? 'Draft' : i.intent === 'start' ? 'Live' : 'Upcoming'
  const data: Record<string, unknown> = {
    title: i.title, subject: i.subject, teacher: i.teacher, date, startTime, endTime, academicYear: i.academicYear, branch: i.branch, semester: i.semester, group: i.group,
    participants: draft ? i.participantIds : i.participantIds, problems: i.problems.map((p) => ({ problem: byCode.get(p.code), marks: p.marks })), settings: i.settings, status,
  }
  if (i.intent === 'start') data.telemetry = { online: 0, submissions: 0, awaitingReview: 0, completion: 0, remainingSec: (toMin(endTime)! - toMin(startTime)!) * 60 }
  try {
    if (existing) {
      if (existing.status === 'Upcoming' && status === 'Upcoming' && (existing.date !== date || existing.startTime !== startTime || existing.endTime !== endTime))
        data.history = [...(existing.history ?? []).map(({ id: _id, ...h }) => h), { event: 'Rescheduled', at: new Date().toISOString(), note: `${existing.date} ${existing.startTime} → ${date} ${startTime}` }]
      if (existing.status === 'Upcoming' && i.intent === 'draft') data.status = 'Upcoming' // editing keeps an upcoming session upcoming
      await payload.update({ collection: 'lab-sessions', ...SYS, id: existing.id, data: data as never })
      return { ok: true, code: existing.code ?? i.code!, message: i.intent === 'start' ? 'Session started' : 'Changes saved' }
    }
    const doc = await payload.create({ collection: 'lab-sessions', ...SYS, data: data as never })
    return { ok: true, code: doc.code ?? '', message: i.intent === 'start' ? 'Session started' : i.intent === 'draft' ? 'Draft saved' : 'Session scheduled' }
  } catch (e) { return fail(e) }
}

export async function startSession(code: string): Promise<R> {
  const { payload, doc } = await find(code); if (!doc) return noSession
  if (doc.status !== 'Upcoming') return { ok: false, errors: { _form: 'Only upcoming sessions can be started.' } }
  const dur = toMin(doc.endTime ?? '') !== null && toMin(doc.startTime ?? '') !== null && toMin(doc.endTime!)! > toMin(doc.startTime!)! ? toMin(doc.endTime!)! - toMin(doc.startTime!)! : 120
  const s = nowMin(); const end = Math.min(s + dur, 23 * 60 + 59)
  try {
    await payload.update({ collection: 'lab-sessions', ...SYS, id: doc.id, data: { status: 'Live', date: todayStr(), startTime: hhmm(s), endTime: hhmm(end), telemetry: { online: 0, submissions: 0, awaitingReview: 0, completion: 0, remainingSec: (end - s) * 60 } } })
    return { ok: true, code: doc.code ?? code, message: `${doc.title} is live` }
  } catch (e) { return fail(e) }
}
export async function cancelSession(code: string, reason: string): Promise<R> {
  const { payload, doc } = await find(code); if (!doc) return noSession
  const why = str(reason, 200).trim()
  if (why.length < 3) return { ok: false, errors: { reason: 'Add a short reason (3+ characters) so students know why.' } }
  if (doc.status !== 'Upcoming') return { ok: false, errors: { _form: 'Only upcoming sessions can be cancelled.' } }
  try { await payload.update({ collection: 'lab-sessions', ...SYS, id: doc.id, data: { status: 'Cancelled', cancelReason: why } }); return { ok: true, code: doc.code ?? code, message: 'Session cancelled' } } catch (e) { return fail(e) }
}
export async function endSession(code: string): Promise<R> {
  const { payload, doc } = await find(code); if (!doc) return noSession
  if (doc.status !== 'Live') return { ok: false, errors: { _form: 'Only live sessions can be ended.' } }
  const t = doc.telemetry, enrolled = Math.max(1, (doc.participants ?? []).length)
  const completion = t?.completion ?? 0, subs = t?.submissions ?? 0
  // Simulated roll-up of the live counters into historical results.
  const results = { attendance: Math.round(Math.min(100, ((t?.online ?? 0) / enrolled) * 100 + 4)), score: Math.min(100, Math.round(completion * 1.1)), accuracy: Math.round(completion * 0.9), completion, submissions: subs, accepted: Math.round(subs * 0.62), aiRate: 11 }
  try { await payload.update({ collection: 'lab-sessions', ...SYS, id: doc.id, data: { status: 'Completed', results } }); return { ok: true, code: doc.code ?? code, message: 'Session ended. Results recorded.' } } catch (e) { return fail(e) }
}
export async function duplicateSession(code: string): Promise<R> {
  const { payload, doc } = await find(code); if (!doc) return noSession
  try {
    const copy = await payload.create({ collection: 'lab-sessions', ...SYS, data: {
      title: `${doc.title} (copy)`, subject: doc.subject, teacher: doc.teacher, date: doc.date ? addDays(doc.date, 7) : '', startTime: doc.startTime, endTime: doc.endTime,
      academicYear: doc.academicYear, branch: doc.branch, semester: doc.semester, group: doc.group, status: 'Draft', participants: (doc.participants ?? []).map((p) => (typeof p === 'string' ? p : p.id)),
      problems: (doc.problems ?? []).map((r) => ({ problem: typeof r.problem === 'string' ? r.problem : r.problem.id, marks: r.marks })), settings: doc.settings ? { ...doc.settings } : undefined,
    } as never })
    return { ok: true, code: copy.code ?? '', message: `Duplicated as ${copy.code}, saved as draft` }
  } catch (e) { return fail(e) }
}
export async function deleteSession(code: string): Promise<R> {
  const { payload, doc } = await find(code); if (!doc) return noSession
  if (doc.status !== 'Draft' && doc.status !== 'Cancelled') return { ok: false, errors: { _form: 'Only drafts and cancelled sessions can be deleted.' } }
  await payload.delete({ collection: 'lab-sessions', ...SYS, id: doc.id })
  return { ok: true, code, message: `Deleted ${doc.title}` }
}

type MonitoringR = MonitoringResult
const pct = (v: unknown) => Math.min(100, Math.max(0, Math.round(num(v, 0))))
const cnt = (v: unknown) => Math.min(100000, Math.max(0, Math.round(num(v, 0))))

/** Push the end time of live sessions back and keep the remaining-time snapshot in step. */
export async function extendSessions(input: ExtendSessionsRequest): Promise<MonitoringR> {
  const items = arr(input, 6).map((x) => { const i = rec(x); return { code: str(i.code, 20), minutes: num(i.minutes), remainingSec: cnt(i.remainingSec) } })
  if (!items.length) return { ok: false, errors: { _form: 'No sessions selected.' } }
  const payload = await getPayloadClient()
  const docs = []
  for (const it of items) {
    if (![5, 10, 15, 30].includes(it.minutes)) return { ok: false, errors: { _form: 'Choose 5, 10, 15 or 30 minutes.' } }
    const { docs: found } = await payload.find({ collection: 'lab-sessions', ...SYS, depth: 0, limit: 1, where: { code: { equals: it.code } } })
    const doc = found[0]
    if (!doc || doc.status !== 'Live') return { ok: false, errors: { _form: `${it.code} is no longer live.` } }
    const end = toMin(doc.endTime ?? '')
    if (end === null) return { ok: false, errors: { _form: `${it.code} has no end time.` } }
    if (end + it.minutes > 23 * 60 + 59) return { ok: false, errors: { _form: `${it.code} can’t run past midnight. Choose a shorter extension.` } }
    docs.push({ doc, it, end })
  }
  try {
    for (const { doc, it, end } of docs) await payload.update({ collection: 'lab-sessions', ...SYS, id: doc.id, data: { endTime: hhmm(end + it.minutes), telemetry: { ...(doc.telemetry ?? {}), remainingSec: it.remainingSec + it.minutes * 60 } } })
    return { ok: true, message: `Extended by ${items[0].minutes} minutes` }
  } catch (e) { const r = toErrors(e); return { ok: false, errors: r.errors, message: r.message } }
}

/** End live sessions and record the final classroom numbers as their historical results. */
export async function endLiveSessions(input: EndLiveSessionsRequest): Promise<MonitoringR> {
  const items = arr(input, 6).map((x) => { const i = rec(x); return { code: str(i.code, 20), enrolled: cnt(i.enrolled), joined: cnt(i.joined), submissions: cnt(i.submissions), accepted: cnt(i.accepted), completion: pct(i.completion), score: pct(i.score), accuracy: pct(i.accuracy), aiRate: pct(i.aiRate) } })
  if (!items.length) return { ok: false, errors: { _form: 'No sessions selected.' } }
  const payload = await getPayloadClient()
  try {
    for (const it of items) {
      const { docs } = await payload.find({ collection: 'lab-sessions', ...SYS, depth: 0, limit: 1, where: { code: { equals: it.code } } })
      const doc = docs[0]
      if (!doc || doc.status !== 'Live') return { ok: false, errors: { _form: `${it.code} is no longer live.` } }
      await payload.update({ collection: 'lab-sessions', ...SYS, id: doc.id, data: { status: 'Completed', results: { attendance: it.enrolled ? pct((it.joined / it.enrolled) * 100) : 0, score: it.score, accuracy: it.accuracy, completion: it.completion, submissions: it.submissions, accepted: it.accepted, aiRate: it.aiRate } } })
    }
    return { ok: true, message: items.length > 1 ? `Ended ${items.length} sessions. Results recorded.` : 'Session ended. Results recorded.' }
  } catch (e) { const r = toErrors(e); return { ok: false, errors: r.errors, message: r.message } }
}

/** GET /sessions/live/banner. Called from the browser on every navigation so the top bar tracks start and end. */
export async function getLiveBanner(): Promise<LiveBannerResponse> {
  const { docs } = await findLiveBanner()
  const s = docs[0]
  return { count: docs.length, live: s ? { code: s.code ?? s.id, title: s.title, group: s.group, remainingSec: s.telemetry?.remainingSec ?? 3600 } : null }
}
