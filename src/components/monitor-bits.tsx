'use client'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Check, Minus, Pencil, X, LogIn, LogOut, Play, Sparkles, Flag, PartyPopper, Bug, TimerOff, Code2 } from 'lucide-react'
import { ago, attemptsOfCell, stuStats, type CellState, type Ev, type EvKind, type Sim, type SimProblem, type Stu } from '@/services/sessions/mock/live-sim'
import type { Tone } from './ui'

export const CELLS: Record<CellState, { label: string; cls: string; icon: ReactNode; dot: string }> = {
  A: { label: 'Accepted', cls: 'border-ok/25 bg-oksoft text-ok', icon: <Check size={13} strokeWidth={2.75} />, dot: 'bg-ok' },
  T: { label: 'Attempting', cls: 'border-warn/30 bg-warnsoft text-warn', icon: <Pencil size={12} strokeWidth={2.25} />, dot: 'bg-warn' },
  W: { label: 'Unsuccessful', cls: 'border-err/25 bg-errsoft text-err', icon: <X size={13} strokeWidth={2.75} />, dot: 'bg-err' },
  N: { label: 'Not started', cls: 'border-line bg-sunken text-faint', icon: <Minus size={12} />, dot: 'bg-line2' },
}
export const CELL_ORDER: CellState[] = ['A', 'T', 'W', 'N']

export const EVT: Record<EvKind, { icon: ReactNode; tone: string; verb: (pl: string, n?: number) => string }> = {
  join: { icon: <LogIn size={12} />, tone: 'text-faint', verb: () => 'joined the session' },
  leave: { icon: <LogOut size={12} />, tone: 'text-faint', verb: () => 'went offline' },
  start: { icon: <Play size={11} />, tone: 'text-muted', verb: (p) => `opened ${p}` },
  accepted: { icon: <Check size={12} strokeWidth={2.75} />, tone: 'text-ok', verb: (p, n) => `solved ${p} on attempt ${n ?? 1}` },
  wrong: { icon: <X size={12} strokeWidth={2.75} />, tone: 'text-err', verb: (p, n) => `wrong answer on ${p} (attempt ${n})` },
  compile: { icon: <Code2 size={12} />, tone: 'text-err', verb: (p, n) => `compile error on ${p} (attempt ${n})` },
  runtime: { icon: <Bug size={12} />, tone: 'text-err', verb: (p, n) => `runtime error on ${p} (attempt ${n})` },
  tle: { icon: <TimerOff size={12} />, tone: 'text-err', verb: (p, n) => `time limit exceeded on ${p} (attempt ${n})` },
  'ai-hint': { icon: <Sparkles size={12} />, tone: 'text-ai', verb: (p, n) => `asked the AI assistant for a hint on ${p} (${n} of 3)` },
  'ai-debug': { icon: <Sparkles size={12} />, tone: 'text-ai', verb: (p, n) => `asked the AI assistant to help debug ${p} (${n} of 3)` },
  review: { icon: <Flag size={11} />, tone: 'text-warn', verb: (p) => `flagged for review on ${p}` },
  done: { icon: <PartyPopper size={12} />, tone: 'text-ok', verb: () => 'finished every problem' },
}
export const EV_GROUPS = [
  { value: 'all', label: 'All', kinds: null },
  { value: 'sub', label: 'Submissions', kinds: ['accepted', 'wrong', 'compile', 'runtime', 'tle'] },
  { value: 'ai', label: 'AI', kinds: ['ai-hint', 'ai-debug'] },
  { value: 'flag', label: 'Flags', kinds: ['review'] },
] as const

/** Stable key for persisted review notes and status: ids restart each page load, so pair with the student and problem. */
export const rkey = (r: { id: string; sid: string; pi: number }) => `${r.id}:${r.sid}:${r.pi}`
export const pLabel = (pi: number) => `P${pi + 1}`
export const statusTone = (s: string): Tone => (s === 'Open' ? 'warn' : s === 'In review' ? 'brand' : s === 'Resolved' ? 'ok' : 'neutral')

/** Clock text for a simulated moment: session start + elapsed. */
export function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(init)
  useEffect(() => { try { const raw = localStorage.getItem(key); if (raw) setV(JSON.parse(raw)) } catch { /* ignore corrupt */ } }, [key])
  const set = useCallback((f: (p: T) => T) => setV((p) => { const n = f(p); try { localStorage.setItem(key, JSON.stringify(n)) } catch { /* storage full or blocked */ } return n }), [key])
  return [v, set] as const
}

export type Activity = 'online' | 'idle' | 'offline' | 'absent'
export const IDLE_SEC = 600
export const activityOf = (s: Stu, t: number): Activity => (!s.joined ? 'absent' : !s.online ? 'offline' : t - s.last > IDLE_SEC ? 'idle' : 'online')
export const ACT_STYLE: Record<Activity, { label: string; dot: string; tone: Tone }> = {
  online: { label: 'Online', dot: 'bg-ok', tone: 'ok' }, idle: { label: 'Idle', dot: 'bg-warn', tone: 'warn' },
  offline: { label: 'Offline', dot: 'bg-faint', tone: 'neutral' }, absent: { label: 'Absent', dot: 'bg-line2', tone: 'neutral' },
}
export const lastSeen = (s: Stu, t: number) => (!s.joined ? 'never joined' : ago(Math.max(0, t - s.last)))

/** Bit string of review-flagged problems for a student; stable across ticks so memoised rows skip re-render. */
export const flagMask = (sim: Sim, sid: string, P: number) => {
  let m = ''
  for (let i = 0; i < P; i++) m += sim.reviews.some((r) => r.sid === sid && r.pi === i && (r.status === 'Open' || r.status === 'In review')) ? '1' : '0'
  return m
}

export const MATRIX_FILTERS = [
  { value: 'all', label: 'All students' }, { value: 'help', label: 'Needs help' }, { value: 'online', label: 'Online now' }, { value: 'offline', label: 'Offline or absent' },
  { value: 'notstarted', label: 'Not started' }, { value: 'done', label: 'Finished all' }, { value: 'ai', label: 'Used AI help' }, { value: 'review', label: 'Needs review' },
] as const
export type MatrixFilter = (typeof MATRIX_FILTERS)[number]['value']
export const MATRIX_SORTS = [
  { value: 'roll', label: 'Roll no.' }, { value: 'name', label: 'Name' }, { value: 'solved', label: 'Solved (most)' }, { value: 'attempts', label: 'Attempts (most)' }, { value: 'recent', label: 'Recently active' },
] as const
export type MatrixSort = (typeof MATRIX_SORTS)[number]['value']

/** "Needs help": three or more failed submissions on the current problem, or two failures plus a long time on it. */
export const needsHelp = (s: Stu, problems: SimProblem[], t: number) => {
  const st = stuStats(s, problems, t)
  if (st.current < 0 || !s.online) return false
  const c = s.cells[st.current]
  return c.kinds.length >= 3 || (c.kinds.length >= 2 && (t - c.since) / 60 + c.mins > 14)
}
export const hasFlag = (sim: Sim, sid: string) => sim.reviews.some((r) => r.sid === sid && (r.status === 'Open' || r.status === 'In review'))

export function matchFilter(f: MatrixFilter, s: Stu, sim: Sim, problems: SimProblem[]) {
  switch (f) {
    case 'help': return needsHelp(s, problems, sim.t)
    case 'online': return s.online
    case 'offline': return !s.online
    case 'notstarted': return s.cells[0].st === 'N'
    case 'done': return s.cells.every((c) => c.st === 'A')
    case 'ai': return s.cells.some((c) => c.ai > 0)
    case 'review': return hasFlag(sim, s.id)
    default: return true
  }
}
export function sortStudents(list: Stu[], by: MatrixSort, problems: SimProblem[], t: number) {
  const k = (s: Stu) => (by === 'solved' ? -stuStats(s, problems, t).solved : by === 'attempts' ? -s.cells.reduce((a, c) => a + attemptsOfCell(c), 0) : by === 'recent' ? -s.last : 0)
  return list.slice().sort((a, b) => by === 'name' ? a.name.localeCompare(b.name) : by === 'roll' ? a.roll.localeCompare(b.roll) : k(a) - k(b) || a.roll.localeCompare(b.roll))
}
export type { Ev }
