'use server'
import { getPayloadClient } from '@/lib/payload'
import { arr, bool, num, oneOf, rec, str, strArr, toErrors } from '@/lib/action-utils'
import { validateProblem, type Errors } from '@/lib/problem-validation'
import type { Problem as PDoc } from '@/payload-types'
import { COURSE_CATALOG as C } from '../courses/data'
import type { Problem, ProblemResult, ProblemStatus as Status, SaveProblemIntent } from './types'

// These run on the server after validation; the app has no teacher login yet, so writes use trusted (override) access.
const SYS = { overrideAccess: true } as const

/** Allowlist every submitted field; anything unknown is dropped and wrong types fall back to safe defaults. */
function sanitize(input: unknown): Problem {
  const i = rec(input), q = rec(i.quality), r = rec(i.reference)
  return {
    id: str(i.id, 20), title: str(i.title, 120), subject: oneOf(i.subject, C.subjects, C.subjects[0]), topic: oneOf(i.topic, C.topics, C.topics[0]), tags: strArr(i.tags, 6, 40),
    difficulty: oneOf(i.difficulty, ['Easy', 'Medium', 'Hard'] as const, 'Easy'), marks: num(i.marks), status: oneOf(i.status, ['Published', 'Draft', 'Archived'] as const, 'Draft'),
    statement: str(i.statement, 20000), inputFormat: str(i.inputFormat, 4000), outputFormat: str(i.outputFormat, 4000), constraints: str(i.constraints, 4000),
    examples: arr(i.examples, 20).map((x, n) => { const e = rec(x); return { id: str(e.id, 20) || String(n), input: str(e.input, 5000), output: str(e.output, 5000), explanation: str(e.explanation, 500) } }),
    tests: arr(i.tests, 200).map((x, n) => { const t = rec(x); return { id: str(t.id, 20) || String(n), input: str(t.input, 20000), output: str(t.output, 20000), hidden: bool(t.hidden, true), weight: num(t.weight) } }),
    timeMs: num(i.timeMs), memMb: num(i.memMb), timeComplexity: oneOf(i.timeComplexity, C.timeComplexities, 'O(n)'), spaceComplexity: oneOf(i.spaceComplexity, C.spaceComplexities, 'O(1)'),
    languages: strArr(i.languages, 5, 20).filter((l) => C.languages.includes(l)), partial: bool(i.partial, true),
    quality: { enabled: bool(q.enabled, true), criteria: strArr(q.criteria, 5, 60).filter((c) => C.problemQualityCriteria.includes(c)), weightPct: [0, 10, 20].includes(num(q.weightPct)) ? num(q.weightPct) : 0 },
    reference: { enabled: bool(r.enabled), lang: oneOf(r.lang, C.languages, 'Java'), code: str(r.code, 20000) },
    ai: oneOf(i.ai, C.problemAiModes.map((m) => m.v), 'concept') as Problem['ai'], aiLimit: num(i.aiLimit, 3), assigned: 0, acceptance: null, attempts: null, solveMin: null, modified: '',
  }
}
const rows = <T extends { id: string }>(a: T[]) => a.map(({ id: _id, ...rest }) => rest)

export async function saveProblem(input: Problem, intent: SaveProblemIntent): Promise<ProblemResult> {
  const p = sanitize(input)
  const payload = await getPayloadClient()
  const { docs: all } = await payload.find({ collection: 'problems', ...SYS, depth: 0, pagination: false, select: { code: true, title: true, status: true } })
  const others = all.map((d) => ({ id: d.code ?? '', title: d.title }))
  const existing = p.id ? all.find((d) => d.code === p.id) : undefined
  if (p.id && !existing) return { ok: false, errors: { _form: 'This problem no longer exists.' } }
  const errs = validateProblem({ ...p, id: p.id }, others)
  const blocking: Errors = intent === 'publish' ? errs : Object.fromEntries(Object.entries(errs).filter(([k]) => k === 'title' || k === 'marks'))
  if (Object.keys(blocking).length) return { ok: false, errors: blocking }
  const status: Status = intent === 'publish' ? 'Published' : existing && existing.status !== 'Draft' ? (existing.status as Status) : 'Draft'
  const data = {
    title: p.title.trim(), status, subject: p.subject, topic: p.topic, difficulty: p.difficulty, marks: p.marks, tags: p.tags,
    statement: p.statement, inputFormat: p.inputFormat, outputFormat: p.outputFormat, constraints: p.constraints, examples: rows(p.examples), tests: rows(p.tests),
    timeMs: Number.isFinite(p.timeMs) ? p.timeMs : 1000, memMb: Number.isFinite(p.memMb) ? p.memMb : 256, timeComplexity: p.timeComplexity, spaceComplexity: p.spaceComplexity,
    languages: p.languages as PDoc['languages'], partial: p.partial, quality: p.quality as PDoc['quality'], reference: p.reference as PDoc['reference'], ai: p.ai, aiLimit: Number.isFinite(p.aiLimit) ? p.aiLimit : 3,
  }
  try {
    if (existing) { await payload.update({ collection: 'problems', ...SYS, id: existing.id, data: data as never }); return { ok: true, code: p.id } }
    const doc = await payload.create({ collection: 'problems', ...SYS, data: data as never })
    return { ok: true, code: doc.code ?? '' }
  } catch (e) { const r = toErrors(e); return { ok: false, errors: r.errors, message: r.message } }
}

const sessionsUsing = async (ids: string[], statuses?: string[]) => {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({ collection: 'lab-sessions', ...SYS, depth: 0, pagination: false, select: { code: true, status: true, problems: true } })
  return docs.filter((s) => (!statuses || statuses.includes(s.status)) && (s.problems ?? []).some((r) => ids.includes(typeof r.problem === 'string' ? r.problem : r.problem.id)))
}
const resolve = async (codes: string[]) => { const payload = await getPayloadClient(); const { docs } = await payload.find({ collection: 'problems', ...SYS, depth: 0, pagination: false, where: { code: { in: strArr(codes, 100, 20) } }, select: { code: true, title: true } }); return docs }

export async function duplicateProblem(code: string): Promise<ProblemResult> {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({ collection: 'problems', ...SYS, depth: 0, limit: 1, where: { code: { equals: str(code, 20) } } })
  const src = docs[0]; if (!src) return { ok: false, errors: { _form: 'Problem not found.' } }
  const { docs: titles } = await payload.find({ collection: 'problems', ...SYS, depth: 0, pagination: false, select: { title: true } })
  const taken = new Set(titles.map((t) => t.title.toLowerCase()))
  let title = `${src.title} (copy)`; for (let n = 2; taken.has(title.toLowerCase()); n++) title = `${src.title} (copy ${n})`
  try {
    const { id: _i, code: _c, createdAt: _a, updatedAt: _u, stats: _s, ...rest } = src
    const doc = await payload.create({ collection: 'problems', ...SYS, data: { ...rest, title, status: 'Draft', examples: (src.examples ?? []).map(({ id: _x, ...e }) => e), tests: (src.tests ?? []).map(({ id: _x, ...t }) => t) } as never })
    return { ok: true, code: doc.code ?? '', message: `Duplicated as ${doc.code}, saved as draft` }
  } catch (e) { const r = toErrors(e); return { ok: false, errors: r.errors, message: r.message } }
}

export async function setProblemsStatus(codes: string[], status: 'Published' | 'Archived'): Promise<ProblemResult> {
  const found = await resolve(codes); if (!found.length) return { ok: false, errors: { _form: 'No matching problems.' } }
  if (status === 'Archived') {
    const used = await sessionsUsing(found.map((d) => d.id), ['Upcoming', 'Live'])
    if (used.length) return { ok: false, errors: { _form: `Used by ${used.map((s) => s.code).join(', ')}. Remove it from the scheduled session first.` }, message: 'Problem is on a scheduled session' }
  }
  const payload = await getPayloadClient()
  try { await payload.update({ collection: 'problems', ...SYS, where: { id: { in: found.map((d) => d.id) } }, data: { status } }) } catch (e) { const r = toErrors(e); return { ok: false, errors: r.errors, message: r.message } }
  return { ok: true, code: found[0].code ?? '' }
}

export async function deleteProblems(codes: string[]): Promise<ProblemResult> {
  const found = await resolve(codes); if (!found.length) return { ok: false, errors: { _form: 'No matching problems.' } }
  const used = await sessionsUsing(found.map((d) => d.id))
  if (used.length) return { ok: false, errors: { _form: `Used in ${used.length} lab session${used.length > 1 ? 's' : ''}. Archive it instead to keep history intact.` }, message: 'Problem is used in lab sessions' }
  const payload = await getPayloadClient()
  await payload.delete({ collection: 'problems', ...SYS, where: { id: { in: found.map((d) => d.id) } } })
  return { ok: true, code: found[0].code ?? '' }
}

export async function importProblems(titles: string[]): Promise<ProblemResult> {
  const clean = [...new Set(strArr(titles, 100, 80).map((t) => t.trim()).filter((t) => t.length >= 3))]
  if (!clean.length) return { ok: false, errors: { _form: 'No valid titles found (3+ characters each).' } }
  const payload = await getPayloadClient()
  const { docs } = await payload.find({ collection: 'problems', ...SYS, depth: 0, pagination: false, select: { title: true } })
  const taken = new Set(docs.map((d) => d.title.toLowerCase()))
  const fresh = clean.filter((t) => !taken.has(t.toLowerCase()))
  for (const title of fresh) await payload.create({ collection: 'problems', ...SYS, data: { title, status: 'Draft', subject: C.subjects[0], topic: C.topics[0], difficulty: 'Easy', marks: 10 } as never })
  return { ok: true, code: '', message: `Imported ${fresh.length} draft${fresh.length === 1 ? '' : 's'}${clean.length > fresh.length ? `, skipped ${clean.length - fresh.length} duplicate${clean.length - fresh.length === 1 ? '' : 's'}` : ''}` }
}
