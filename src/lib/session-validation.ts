export const toMin = (t: string) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t); return m ? +m[1] * 60 + +m[2] : null }
export const validDate = (s: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T00:00:00'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s }
export const fmtDuration = (mins: number) => (mins > 0 ? `${Math.floor(mins / 60) ? Math.floor(mins / 60) + 'h ' : ''}${mins % 60 ? (mins % 60) + 'm' : ''}`.trim() : '—')

export type SessionTiming = { date: string; startTime: string; endTime: string }
/** Pure timing validation shared by the wizard, the Server Action and the collection hook. */
export function validateTiming(t: SessionTiming, today: string, opts: { allowPast?: boolean } = {}) {
  const e: Record<string, string> = {}
  if (!validDate(t.date)) e.date = 'Choose a valid date.'
  else if (!opts.allowPast && t.date < today) e.date = 'The date is in the past.'
  const s = toMin(t.startTime), en = toMin(t.endTime)
  if (s === null) e.startTime = 'Enter a start time.'
  if (en === null) e.endTime = 'Enter an end time.'
  if (s !== null && en !== null) {
    if (en <= s) e.endTime = 'End time must be after the start time.'
    else if (en - s < 15) e.endTime = 'Sessions must run at least 15 minutes.'
    else if (en - s > 360) e.endTime = 'Sessions can run at most 6 hours.'
  }
  return e
}

export type ConflictInput = { code?: string; date: string; startTime: string; endTime: string; group: string; branch: string; semester: string; teacher: string }
export type Conflict = { kind: 'group' | 'teacher'; with: { code: string; title: string; startTime: string; endTime: string } }
/** Advisory overlap detection: same cohort or same teacher on the same date with overlapping time. */
export function findConflicts(c: ConflictInput, others: (ConflictInput & { title: string; status: string })[]): Conflict[] {
  const s = toMin(c.startTime), e = toMin(c.endTime)
  if (s === null || e === null || e <= s || !validDate(c.date)) return []
  const out: Conflict[] = []
  for (const o of others) {
    if (o.code === c.code || o.date !== c.date || o.status === 'Cancelled' || o.status === 'Draft') continue
    const os = toMin(o.startTime), oe = toMin(o.endTime)
    if (os === null || oe === null || !(s < oe && os < e)) continue
    const w = { code: o.code ?? '', title: o.title, startTime: o.startTime, endTime: o.endTime }
    if (o.branch === c.branch && o.semester === c.semester && o.group === c.group) out.push({ kind: 'group', with: w })
    else if (o.teacher === c.teacher) out.push({ kind: 'teacher', with: w })
  }
  return out
}
