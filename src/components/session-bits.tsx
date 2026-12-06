import { Badge, LiveDot, type Tone } from './ui'
import { fmtDay, statusTone } from '@/lib/session-types'
import { type Session, type SessionStatus } from '@/services/sessions/types'
import { fmtDuration, toMin } from '@/lib/session-validation'

export function SessionStatusBadge({ s }: { s: SessionStatus }) {
  return <Badge tone={statusTone[s] as Tone}>{s === 'Live' && <LiveDot />}{s}</Badge>
}
export const timeRange = (s: Pick<Session, 'startTime' | 'endTime'>) => (s.startTime ? `${s.startTime}–${s.endTime || '…'}` : '—')
export const cohortOf = (s: Pick<Session, 'branch' | 'semester' | 'group'>) => `${s.branch} · ${s.semester} · ${s.group}`
export const when = (s: Pick<Session, 'date' | 'startTime' | 'endTime'>) => (s.date ? `${fmtDay(s.date, { weekday: 'short', month: 'short', day: 'numeric' })}, ${timeRange(s)}` : 'Not scheduled')
export const durationText = (s: Pick<Session, 'startTime' | 'endTime'>) => { const a = toMin(s.startTime), b = toMin(s.endTime); return a !== null && b !== null && b > a ? fmtDuration(b - a) : '—' }
/** Stable pseudo-random 0-99 from an id, so simulated per-student values never change between renders. */
export const hash100 = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 1009; return h % 100 }
