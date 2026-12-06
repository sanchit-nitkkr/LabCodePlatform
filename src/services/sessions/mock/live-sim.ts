import { h01 } from '../../shared/hash'
import type { LiveProblem as SimProblem, LiveRosterEntry as SimStudent } from '../types'
import { AI_PROMPTS, ERROR_TEXT, codeFor, testLabel } from './live-content'

export type { SimProblem, SimStudent }

/* Simulated classroom telemetry. The roster and problems come from Payload; everything below (progress, events,
   reviews) is generated client-side for the prototype and is NOT stored. A real deployment needs an event stream. */
export type CellState = 'N' | 'T' | 'W' | 'A'
export type FailKind = 'wa' | 'ce' | 're' | 'tle'
export type Cell = { st: CellState; kinds: FailKind[]; mins: number; since: number; ai: number }
export type Stu = SimStudent & { skill: number; aiProp: number; online: boolean; joined: boolean; last: number; cells: Cell[] }
export type EvKind = 'join' | 'leave' | 'start' | 'accepted' | 'wrong' | 'compile' | 'runtime' | 'tle' | 'ai-hint' | 'ai-debug' | 'review' | 'done'
export type Ev = { id: number; at: number; kind: EvKind; sid: string; pi?: number; n?: number }
export type ReviewStatus = 'Open' | 'In review' | 'Resolved' | 'Dismissed'
export type Review = { id: string; sid: string; pi: number; kind: 'ai' | 'pattern'; reason: string; evidence: string[]; status: ReviewStatus; at: number }
export type Sim = { t: number; seed: number; students: Stu[]; events: Ev[]; reviews: Review[]; nextEv: number; nextRv: number; hist: number[][]; touch: Record<string, number> }

export const AI_LIMIT = 3
const DF = { Easy: 0.95, Medium: 0.8, Hard: 0.62 } as const
const BASE = { Easy: 6, Medium: 10, Hard: 16 } as const
const TRAP = [6, 4, 3, 7, 5]
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

const rngFrom = (seed: number) => { let a = seed | 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; return { r, seed: () => a } }
const kindFrom = (u: number): FailKind => (u < 0.56 ? 'wa' : u < 0.74 ? 'ce' : u < 0.88 ? 're' : 'tle')
const emptyCell = (): Cell => ({ st: 'N', kinds: [], mins: 0, since: 0, ai: 0 })
export const attemptsOfCell = (c: Cell) => c.kinds.length + (c.st === 'A' ? 1 : 0)
export const minutesOn = (c: Cell, t: number) => c.mins + (c.st === 'T' || c.st === 'W' ? Math.max(0, t - c.since) / 60 : 0)

export function initSim(students: SimStudent[], problems: SimProblem[], elapsedMin = 47): Sim {
  const P = problems.length
  const stu: Stu[] = students.map((s) => {
    const skill = 0.32 + 0.66 * h01(s.id, 'skill')
    const absent = h01(s.id, 'abs') < 0.05
    const left = !absent && h01(s.id, 'left') < 0.08
    const aiProp = 0.12 + 0.75 * Math.pow(h01(s.id, 'aip'), 2)
    const cells = Array.from({ length: P }, emptyCell)
    const avail = absent ? 0 : (left ? elapsedMin * 0.62 : elapsedMin) - h01(s.id, 'late') * 7
    let t = 0
    for (let pi = 0; pi < P; pi++) {
      const p = problems[pi]
      const dur = BASE[p.difficulty] * (1.55 - skill) * (0.75 + 0.5 * h01(s.id, 'd', pi))
      const nf = Math.floor(h01(s.id, 'nf', pi) * (1 + (1 - skill) * 4.5))
      const total = dur + nf * 1.6
      const kinds = Array.from({ length: nf }, (_, k) => kindFrom(h01(s.id, 'k', pi, k)))
      if (avail > 0 && t + total <= avail) { cells[pi] = { st: 'A', kinds, mins: total, since: -(avail - t - total) * 60, ai: 0 }; t += total }
      else {
        const rem = avail - t
        if (rem > 1.2) { const shown = Math.min(nf, Math.floor(rem / 2.4)); const w = shown > 0 && h01(s.id, 'w', pi) < 0.5; cells[pi] = { st: w ? 'W' : 'T', kinds: kinds.slice(0, shown), mins: rem, since: -Math.min(rem, 0.4 + h01(s.id, 'sn', pi) * 4) * 60, ai: 0 }; if (cells[pi].st === 'T') cells[pi].mins = Math.max(0, rem - (-cells[pi].since) / 60) }
        break
      }
    }
    cells.forEach((c, pi) => { if (c.st !== 'N') { const w = { Easy: 0.5, Medium: 1, Hard: 1.6 }[problems[pi].difficulty]; c.ai = Math.min(AI_LIMIT, Math.floor(h01(s.id, 'ai', pi) * (aiProp * w * 3.4 + 0.2))) } })
    const lastBase = absent ? -elapsedMin * 60 : left ? -(elapsedMin * 0.38) * 60 : -h01(s.id, 'la') * 420
    return { ...s, skill, aiProp, online: !absent && !left, joined: !absent, last: lastBase, cells }
  })
  // Seed the review queue from the initial state.
  const reviews: Review[] = []
  let n = 1
  const med = (pi: number) => BASE[problems[pi].difficulty]
  for (const s of stu) for (let pi = 0; pi < P; pi++) {
    const c = s.cells[pi]
    if (reviews.length >= 8) break
    if (c.st === 'A' && c.kinds.length === 0 && problems[pi].difficulty === 'Hard' && c.mins < med(pi) * 0.62 && reviews.filter((r) => r.kind === 'pattern').length < 4)
      reviews.push(patternReview(`R-${n++}`, s, pi, problems[pi], c, med(pi), 0))
    else if (c.ai >= AI_LIMIT && reviews.filter((r) => r.kind === 'ai').length < 3 && h01(s.id, 'rv', pi) < 0.5)
      reviews.push(aiReview(`R-${n++}`, s, pi, problems[pi], c, 0))
  }
  reviews.forEach((r, i) => { r.status = i === 1 ? 'In review' : 'Open'; r.at = -(300 + i * 540) })
  return { t: 0, seed: 20240611, students: stu, events: [], reviews, nextEv: 1, nextRv: n, hist: [problems.map((_, pi) => stu.filter((s) => s.cells[pi].st === 'A').length)], touch: {} }
}
function patternReview(id: string, s: Stu, pi: number, p: SimProblem, c: Cell, median: number, at: number): Review {
  return { id, sid: s.id, pi, kind: 'pattern', status: 'Open', at, reason: `Accepted on the first attempt in ${Math.max(1, Math.round(c.mins))} min on a ${p.difficulty} problem`,
    evidence: [`Class median for this problem is about ${median} min`, 'Editor activity: 2 large paste events (≈380 characters) shortly after opening the problem', 'No in-platform AI requests recorded on this problem'] }
}
function aiReview(id: string, s: Stu, pi: number, p: SimProblem, c: Cell, at: number): Review {
  return { id, sid: s.id, pi, kind: 'ai', status: 'Open', at, reason: `Used all ${AI_LIMIT} recorded AI requests on ${p.title}`,
    evidence: [`${c.ai} in-platform requests recorded (${Math.ceil(c.ai / 2)} hint, ${Math.floor(c.ai / 2)} debugging)`, `Session policy: limited to ${AI_LIMIT} requests per problem`, c.st === 'A' ? `Problem accepted after ${attemptsOfCell(c)} attempt${attemptsOfCell(c) > 1 ? 's' : ''}` : 'Problem still in progress'] }
}

/** The starting state shown on arrival: a few minutes of activity already in the feed. Shared by monitoring and the overview. */
export function warmSim(students: SimStudent[], problems: SimProblem[]): Sim {
  let s = initSim(students, problems)
  for (let i = 0; i < 14; i++) s = tickSim(s, problems, 6, 1)
  return s
}

/** Advance the classroom: one or more students act. Pure: returns a new Sim. */
export function tickSim(sim: Sim, problems: SimProblem[], dt: number, count: number): Sim {
  const { r, seed } = rngFrom(sim.seed + Math.floor(sim.t))
  const t = sim.t + dt
  const students = sim.students.slice()
  const events = sim.events.slice()
  const reviews = sim.reviews.slice()
  const touch = { ...sim.touch }
  let nextEv = sim.nextEv, nextRv = sim.nextRv
  const P = problems.length
  const emit = (kind: EvKind, s: Stu, pi?: number, n?: number) => { events.push({ id: nextEv, at: t, kind, sid: s.id, pi, n }); touch[s.id] = nextEv; nextEv++ }
  for (let e = 0; e < count; e++) {
    let idx = -1
    for (let tries = 0; tries < 8 && idx < 0; tries++) {
      const i = Math.floor(r() * students.length), s = students[i]
      if (!s.online) { if (!s.joined && r() < 0.3) idx = i; else if (s.joined && r() < 0.06) idx = i }
      else idx = i
    }
    if (idx < 0) continue
    const s = { ...students[idx], cells: students[idx].cells.slice() }
    students[idx] = s
    s.last = t
    if (!s.online) { s.online = true; s.joined = true; emit('join', s); continue }
    const cur = s.cells.findIndex((c) => c.st !== 'A')
    if (cur < 0) { if (r() < 0.04) { s.online = false; emit('leave', s) } continue }
    const c = { ...s.cells[cur], kinds: s.cells[cur].kinds.slice() }
    s.cells[cur] = c
    const p = problems[cur]
    if (c.st === 'N') { c.st = 'T'; c.since = t; emit('start', s, cur); continue }
    const roll = r()
    if (c.st === 'W') {
      if (roll < 0.18 && c.ai < AI_LIMIT) { c.ai++; const dbg = r() < 0.6; emit(dbg ? 'ai-debug' : 'ai-hint', s, cur, c.ai); if (c.ai === AI_LIMIT && r() < 0.5) { reviews.push(aiReview(`R-${nextRv++}`, s, cur, p, c, t)); emit('review', s, cur) } }
      else if (roll < 0.75) { c.mins += Math.max(0, t - c.since) / 60; c.st = 'T'; c.since = t }
      continue
    }
    // c.st === 'T': attempting
    if (roll < 0.14 && c.ai < AI_LIMIT) {
      c.ai++; const dbg = r() < 0.45; emit(dbg ? 'ai-debug' : 'ai-hint', s, cur, c.ai)
      if (c.ai === AI_LIMIT && r() < 0.5) { reviews.push(aiReview(`R-${nextRv++}`, s, cur, p, c, t)); emit('review', s, cur) }
      continue
    }
    if (roll < 0.6) {
      const pOk = clamp(s.skill * DF[p.difficulty] + 0.07 * Math.min(c.ai, 2) + 0.06 * c.kinds.length, 0.12, 0.93)
      c.mins += Math.max(0, t - c.since) / 60
      if (r() < pOk) {
        c.st = 'A'; c.since = t
        emit('accepted', s, cur, attemptsOfCell(c))
        if (p.difficulty === 'Hard' && c.kinds.length === 0 && c.mins < BASE.Hard * 0.5 && r() < 0.25) { reviews.push(patternReview(`R-${nextRv++}`, s, cur, p, c, BASE.Hard, t)); emit('review', s, cur) }
        if (s.cells.every((x) => x.st === 'A')) emit('done', s)
      } else {
        const k = kindFrom(r()); c.kinds.push(k); c.st = 'W'; c.since = t
        emit(k === 'wa' ? 'wrong' : k === 'ce' ? 'compile' : k === 're' ? 'runtime' : 'tle', s, cur, attemptsOfCell(c))
      }
    }
  }
  const hist = [...sim.hist, problems.map((_, pi) => students.filter((x) => x.cells[pi].st === 'A').length)].slice(-60)
  void P
  return { t, seed: seed(), students, events: events.slice(-160), reviews, nextEv, nextRv, hist, touch }
}

/* ───────── derived selectors ───────── */
export type StuStats = { solved: number; attempts: number; accuracy: number; score: number; mins: number; ai: number; aiProblems: number; attempted: number; current: number; w: number }
export function stuStats(s: Stu, problems: SimProblem[], t: number): StuStats {
  let solved = 0, attempts = 0, score = 0, mins = 0, ai = 0, aiProblems = 0, attempted = 0, current = -1, w = 0
  s.cells.forEach((c, pi) => {
    if (c.st === 'A') { solved++; score += problems[pi].marks }
    if (c.st !== 'N') { attempted++; mins += minutesOn(c, t); if (current < 0 && c.st !== 'A') current = pi }
    if (c.st === 'W') w++
    attempts += attemptsOfCell(c); ai += c.ai; if (c.ai > 0) aiProblems++
  })
  return { solved, attempts, accuracy: attempts ? Math.round((solved / attempts) * 100) : 0, score, mins: Math.round(mins), ai, aiProblems, attempted, current, w }
}
export type ClassStats = { enrolled: number; online: number; joined: number; submissions: number; accepted: number; avgSolved: number; completedAll: number; ai: number; review: number; completion: number; score: number; accuracy: number; aiRate: number; recent: number }
export function classStats(sim: Sim, students: Stu[], problems: SimProblem[]): ClassStats {
  const ids = new Set(students.map((s) => s.id))
  let submissions = 0, accepted = 0, completedAll = 0, ai = 0, online = 0, joined = 0, scoreSum = 0, attemptedCells = 0, aiCells = 0
  const total = students.length * problems.length
  for (const s of students) {
    if (s.online) online++
    if (s.joined) joined++
    let solved = 0
    s.cells.forEach((c, pi) => { submissions += attemptsOfCell(c); if (c.st === 'A') { accepted++; solved++; scoreSum += problems[pi].marks } ai += c.ai; if (c.st !== 'N') attemptedCells++; if (c.ai > 0) aiCells++ })
    if (solved === problems.length) completedAll++
  }
  const maxScore = problems.reduce((a, p) => a + p.marks, 0) * Math.max(1, students.length)
  const review = sim.reviews.filter((r) => ids.has(r.sid) && (r.status === 'Open' || r.status === 'In review')).length
  const recent = sim.events.filter((e) => ids.has(e.sid) && sim.t - e.at < 60 && ['accepted', 'wrong', 'compile', 'runtime', 'tle'].includes(e.kind)).length
  return { enrolled: students.length, online, joined, submissions, accepted, avgSolved: students.length ? accepted / students.length : 0, completedAll, ai, review, completion: total ? Math.round((accepted / total) * 100) : 0, score: maxScore ? Math.round((scoreSum / maxScore) * 100) : 0, accuracy: submissions ? Math.round((accepted / submissions) * 100) : 0, aiRate: attemptedCells ? Math.round((aiCells / attemptedCells) * 100) : 0, recent }
}
export type ProbStats = { attempting: number; solved: number; started: number; success: number; avgMins: number | null; avgAttempts: number | null; states: Record<CellState, number>; kinds: Record<FailKind, number>; ai: number }
export function probStats(students: Stu[], pi: number, t: number): ProbStats {
  const states: Record<CellState, number> = { N: 0, T: 0, W: 0, A: 0 }, kinds: Record<FailKind, number> = { wa: 0, ce: 0, re: 0, tle: 0 }
  let solved = 0, solveMins = 0, att = 0, started = 0, ai = 0
  for (const s of students) {
    const c = s.cells[pi]; states[c.st]++
    if (c.st === 'N') continue
    started++; att += attemptsOfCell(c); ai += c.ai
    c.kinds.forEach((k) => kinds[k]++)
    if (c.st === 'A') { solved++; solveMins += c.mins }
  }
  void t
  return { attempting: states.T + states.W, solved, started, success: started ? Math.round((solved / started) * 100) : 0, avgMins: solved ? Math.round(solveMins / solved) : null, avgAttempts: started ? Math.round((att / started) * 10) / 10 : null, states, kinds, ai }
}

/* ───────── per-cell detail (deterministic; used by the drawer and problem analytics) ───────── */
export type Attempt = { n: number; status: 'Accepted' | 'Wrong Answer' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded'; kind: FailKind | 'ok'; passed: number; total: number; failed: number[]; runtime: number; mem: number; agoSec: number; code: string; bugLine: number; note: string; error?: string }
const STATUS = { wa: 'Wrong Answer', ce: 'Compilation Error', re: 'Runtime Error', tle: 'Time Limit Exceeded' } as const
export function failedTests(sid: string, pi: number, k: number, total: number, kind: FailKind): number[] {
  if (kind === 'ce') return []
  if (kind === 'tle') return [total - 1, total - 2].filter((x) => x >= 0)
  if (kind === 're') return [clamp(2 + Math.floor(h01(sid, 're', pi, k) * Math.max(1, total - 5)), 0, total - 1)]
  const count = 1 + Math.floor(h01(sid, 'fc', pi, k) * 3), out = new Set<number>()
  if (h01(sid, 'trap', pi, k) < 0.5) out.add(Math.min(total - 1, TRAP[pi % TRAP.length]))
  for (let i = 0; out.size < count && i < 8; i++) out.add(clamp(3 + Math.floor(Math.pow(h01(sid, 'ft', pi, k, i), 1.8) * Math.max(1, total - 3)), 0, total - 1))
  return [...out].sort((a, b) => a - b)
}
export function attemptsOf(s: Stu, pi: number, p: SimProblem, now: number): Attempt[] {
  const c = s.cells[pi], n = attemptsOfCell(c), out: Attempt[] = []
  const gap = n > 0 ? Math.max(70, (minutesOn(c, now) * 60) / n) : 0
  const tail = c.st === 'T' || c.st === 'W' ? Math.max(10, now - c.since) : Math.max(5, now - c.since)
  for (let k = 0; k < n; k++) {
    const ok = c.st === 'A' && k === n - 1
    const kind: FailKind | 'ok' = ok ? 'ok' : c.kinds[k]
    const failed = ok ? [] : failedTests(s.id, pi, k, p.tests, kind as FailKind)
    const passed = ok ? p.tests : kind === 'ce' ? 0 : kind === 're' ? failed[0] ?? 0 : p.tests - failed.length
    const code = codeFor(p.code, !ok)
    out.push({
      n: k + 1, status: ok ? 'Accepted' : STATUS[kind as FailKind], kind, passed, total: p.tests, failed,
      runtime: kind === 'tle' ? 2000 + Math.round(h01(s.id, 'rt', pi, k) * 400) : kind === 'ce' ? 0 : Math.round(38 + h01(s.id, 'rt', pi, k) * 150), mem: kind === 'ce' ? 0 : +(17 + h01(s.id, 'mem', pi, k) * 22).toFixed(1),
      agoSec: Math.round(tail + (n - 1 - k) * gap), code: code.text, bugLine: kind === 'wa' || kind === 'tle' ? code.bugLine : -1, note: kind === 'wa' || kind === 'tle' ? code.note : '',
      error: kind === 'ce' ? ERROR_TEXT.compile[Math.floor(h01(s.id, 'ce', pi, k) * 3)] : kind === 're' ? ERROR_TEXT.runtime[Math.floor(h01(s.id, 'rte', pi, k) * 3)] : undefined,
    })
  }
  return out
}
export type AiEvent = { n: number; type: 'Conceptual hint' | 'Debugging help'; prompt: string; agoSec: number }
export function aiEventsOf(s: Stu, pi: number, now: number): AiEvent[] {
  const c = s.cells[pi]
  return Array.from({ length: c.ai }, (_, k) => {
    const dbg = h01(s.id, 'aity', pi, k) < 0.45
    const pool = dbg ? AI_PROMPTS.debug : AI_PROMPTS.hint
    return { n: k + 1, type: dbg ? 'Debugging help' : 'Conceptual hint', prompt: pool[Math.floor(h01(s.id, 'aip2', pi, k) * pool.length)], agoSec: Math.round(Math.max(20, now - c.since) + (c.ai - k) * 150) } as AiEvent
  })
}
export const ago = (sec: number) => (sec < 45 ? 'just now' : sec < 3600 ? `${Math.max(1, Math.round(sec / 60))}m ago` : `${Math.floor(sec / 3600)}h ${Math.round((sec % 3600) / 60)}m ago`)
export { testLabel }
