import type { SessionSettings } from '@/services/sessions/types'

/* Presentation helpers for lab sessions. The session contracts themselves live in services/sessions/types. */
export const DEFAULT_SETTINGS: SessionSettings = { lateRule: 'grace10', autoSubmit: true, ai: 'problem', aiLimit: 3, results: 'immediate', showLeaderboard: false, lockLanguages: true }
export const statusTone = { Live: 'ok', Upcoming: 'brand', Completed: 'neutral', Draft: 'warn', Cancelled: 'err' } as const
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const fmtDay = (s: string, o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('en-US', o) : '—')
