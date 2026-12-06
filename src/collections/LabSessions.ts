import { ValidationError, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'
import { COURSE_CATALOG as C } from '../services/courses/data'
import { toMin, validDate } from '../lib/session-validation'
const opts = (a: readonly string[]) => a.map((v) => ({ label: v, value: v }))
const bad = (errors: { path: string; message: string }[], req: any) => new ValidationError({ collection: 'lab-sessions', errors, req })

const assignCode: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || !data || data.code) return data
  const { docs } = await req.payload.find({ collection: 'lab-sessions', limit: 1, sort: '-code', depth: 0, select: { code: true }, overrideAccess: true, req })
  const n = Number(String(docs[0]?.code ?? 'LS-240').slice(3)) || 240
  return { ...data, code: `LS-${n + 1}` }
}

/** Durable invariants, enforced for every writer (Admin UI, Server Actions, CLI). */
const invariants: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const m = { ...(originalDoc ?? {}), ...data }
  if (m.status === 'Draft' || m.status === 'Cancelled') return data
  const errors: { path: string; message: string }[] = []
  const s = toMin(m.startTime ?? ''), e = toMin(m.endTime ?? '')
  if (!validDate(m.date ?? '')) errors.push({ path: 'date', message: 'A valid date (YYYY-MM-DD) is required.' })
  if (s === null) errors.push({ path: 'startTime', message: 'Start time must be HH:mm.' })
  if (e === null) errors.push({ path: 'endTime', message: 'End time must be HH:mm.' })
  if (s !== null && e !== null && e <= s) errors.push({ path: 'endTime', message: 'End time must be after the start time.' })
  const pids: (string | number)[] = (m.participants ?? []).map((p: any) => (typeof p === 'object' ? p.id : p))
  const probs: { problem: any; marks: number }[] = m.problems ?? []
  if (!pids.length) errors.push({ path: 'participants', message: 'Select at least one participant.' })
  if (!probs.length) errors.push({ path: 'problems', message: 'Assign at least one problem.' })
  if (probs.some((p) => !(p.marks >= 1))) errors.push({ path: 'problems', message: 'Every problem needs marks of at least 1.' })
  if (errors.length) throw bad(errors, req)
  // Relationship eligibility: participants must belong to the session's cohort.
  if (data.participants || data.branch || data.semester || data.group || data.academicYear) {
    const { docs } = await req.payload.find({ collection: 'students', where: { id: { in: pids } }, limit: pids.length, depth: 0, overrideAccess: true, req })
    const off = docs.filter((x) => x.branch !== m.branch || x.semester !== m.semester || x.group !== m.group || x.academicYear !== m.academicYear)
    if (off.length) throw bad([{ path: 'participants', message: `${off.length} participant${off.length > 1 ? 's' : ''} outside ${m.branch} · ${m.semester} · ${m.group} (${off[0].name}${off.length > 1 ? ' and others' : ''}).` }], req)
  }
  // One live session per cohort at a time.
  if (m.status === 'Live') {
    const { docs: live } = await req.payload.find({ collection: 'lab-sessions', where: { and: [{ status: { equals: 'Live' } }, { branch: { equals: m.branch } }, { semester: { equals: m.semester } }, { group: { equals: m.group } }, ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : [])] }, limit: 1, depth: 0, select: { code: true }, overrideAccess: true, req })
    if (live[0]) throw bad([{ path: 'status', message: `${m.group} already has a live session (${live[0].code}). End it before starting another.` }], req)
  }
  // Problems on an active schedule must be published.
  if ((m.status === 'Upcoming' || m.status === 'Live') && data.problems) {
    const ids = probs.map((p) => (typeof p.problem === 'object' ? p.problem.id : p.problem))
    const { docs } = await req.payload.find({ collection: 'problems', where: { id: { in: ids } }, limit: ids.length, depth: 0, overrideAccess: true, req })
    const draft = docs.find((p) => p.status !== 'Published')
    if (draft) throw bad([{ path: 'problems', message: `“${draft.title}” is ${String(draft.status).toLowerCase()} and can’t be assigned to a scheduled session.` }], req)
  }
  return data
}

/** Append lifecycle events when the status changes (seeded documents may supply their own history). */
const trackHistory: CollectionBeforeChangeHook = async ({ data, originalDoc, operation }) => {
  const prev = originalDoc?.status as string | undefined
  const next = (data.status ?? prev) as string | undefined
  if (!next) return data
  const history = [...((data.history ?? originalDoc?.history ?? []) as { event: string; at: string; note?: string }[])]
  const now = new Date().toISOString()
  const map: Record<string, string> = { Draft: 'Created', Upcoming: 'Scheduled', Live: 'Started', Completed: 'Ended', Cancelled: 'Cancelled' }
  if (operation === 'create' && !history.length) { history.push({ event: 'Created', at: now }); if (next !== 'Draft') history.push({ event: map[next], at: now }) }
  else if (operation === 'update' && prev && next !== prev) history.push({ event: map[next], at: now, note: next === 'Cancelled' ? data.cancelReason : undefined })
  return { ...data, history }
}

export const LabSessions: CollectionConfig = {
  slug: 'lab-sessions',
  labels: { singular: 'Lab session', plural: 'Lab sessions' },
  admin: { group: 'Lab operations', useAsTitle: 'title', defaultColumns: ['code', 'title', 'date', 'group', 'status'], listSearchableFields: ['code', 'title'] },
  access: { read: () => true, create: ({ req }) => !!req.user, update: ({ req }) => !!req.user, delete: ({ req }) => !!req.user },
  hooks: { beforeValidate: [assignCode], beforeChange: [invariants, trackHistory] },
  fields: [
    { name: 'code', type: 'text', unique: true, index: true, admin: { position: 'sidebar', readOnly: true, description: 'Auto-assigned, e.g. LS-248' } },
    { name: 'status', type: 'select', required: true, defaultValue: 'Draft', index: true, options: opts(['Draft', 'Upcoming', 'Live', 'Completed', 'Cancelled']), admin: { position: 'sidebar' } },
    { name: 'title', type: 'text', required: true, minLength: 3, maxLength: 100 },
    { type: 'row', fields: [{ name: 'subject', type: 'select', required: true, options: opts(C.subjects) }, { name: 'teacher', type: 'select', required: true, options: opts(C.teachers) }] },
    { type: 'row', fields: [
      { name: 'date', type: 'text', index: true, admin: { description: 'YYYY-MM-DD' } },
      { name: 'startTime', type: 'text', admin: { description: 'HH:mm (24h)' } }, { name: 'endTime', type: 'text', admin: { description: 'HH:mm (24h)' } },
    ] },
    { type: 'row', fields: [
      { name: 'academicYear', type: 'select', required: true, options: opts(C.academicYears) }, { name: 'branch', type: 'select', required: true, options: opts(C.branches), index: true },
      { name: 'semester', type: 'select', required: true, options: opts(C.semesters) }, { name: 'group', type: 'select', required: true, options: opts(C.groups) },
    ] },
    { name: 'participants', type: 'relationship', relationTo: 'students', hasMany: true },
    { name: 'problems', type: 'array', admin: { description: 'Order matters: students see problems in this order.' }, fields: [
      { name: 'problem', type: 'relationship', relationTo: 'problems', required: true }, { name: 'marks', type: 'number', required: true, min: 1, max: 100 },
    ] },
    { name: 'settings', type: 'group', fields: [
      { name: 'lateRule', type: 'select', defaultValue: 'grace10', options: [{ label: 'Not allowed', value: 'none' }, { label: '10 minute grace, 10% penalty', value: 'grace10' }, { label: '30 minute grace, 25% penalty', value: 'grace30' }] },
      { name: 'autoSubmit', type: 'checkbox', defaultValue: true, label: 'Auto-submit latest code when time ends' },
      { name: 'ai', type: 'select', defaultValue: 'problem', options: [{ label: 'Use each problem’s policy', value: 'problem' }, { label: 'Disabled for this session', value: 'disabled' }, { label: 'Conceptual hints only', value: 'concept' }, { label: 'Debugging assistance', value: 'debug' }, { label: 'Limited requests', value: 'limited' }] },
      { name: 'aiLimit', type: 'number', min: 1, max: 20, defaultValue: 3 },
      { name: 'results', type: 'select', defaultValue: 'immediate', options: [{ label: 'Show results immediately', value: 'immediate' }, { label: 'After the session ends', value: 'after' }, { label: 'Hold until I release them', value: 'manual' }] },
      { name: 'showLeaderboard', type: 'checkbox', defaultValue: false, label: 'Show classmates’ ranks to students' },
      { name: 'lockLanguages', type: 'checkbox', defaultValue: true },
    ] },
    { name: 'results', type: 'group', admin: { description: 'Historical outcomes of completed sessions' }, fields: [
      { type: 'row', fields: [{ name: 'attendance', type: 'number', min: 0, max: 100 }, { name: 'score', type: 'number', min: 0, max: 100 }, { name: 'accuracy', type: 'number', min: 0, max: 100 }, { name: 'completion', type: 'number', min: 0, max: 100 }] },
      { type: 'row', fields: [{ name: 'submissions', type: 'number', min: 0 }, { name: 'accepted', type: 'number', min: 0 }, { name: 'aiRate', type: 'number', min: 0, max: 100 }] },
    ] },
    { name: 'telemetry', type: 'group', admin: { description: 'Simulated live counters (prototype)' }, fields: [
      { type: 'row', fields: [{ name: 'online', type: 'number', min: 0 }, { name: 'submissions', type: 'number', min: 0 }, { name: 'awaitingReview', type: 'number', min: 0 }, { name: 'completion', type: 'number', min: 0, max: 100 }, { name: 'remainingSec', type: 'number', min: 0 }] },
    ] },
    { name: 'cancelReason', type: 'text', admin: { condition: (d) => d?.status === 'Cancelled' } },
    { name: 'history', type: 'array', admin: { readOnly: true }, fields: [
      { name: 'event', type: 'select', options: opts(['Created', 'Scheduled', 'Rescheduled', 'Started', 'Ended', 'Cancelled']) }, { name: 'at', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } }, { name: 'note', type: 'text' },
    ] },
  ],
}
