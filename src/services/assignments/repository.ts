import type { Problem as PDoc } from '@/payload-types'
import { ANON, payloadClient } from '../shared/request'
import type { Problem, ProblemSummary } from './types'

/* Data source for problems: the Payload `problems` collection (seeded). Only api.ts calls this. */
export const newRowId = () => Math.random().toString(36).slice(2, 9)

const assignedCounts = async () => {
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'lab-sessions', ...ANON, depth: 0, pagination: false, select: { problems: true, status: true }, where: { status: { not_equals: 'Draft' } } })
  const m = new Map<string, number>()
  for (const s of docs) if (s.status !== 'Cancelled') for (const r of s.problems ?? []) { const id = typeof r.problem === 'string' ? r.problem : r.problem.id; m.set(id, (m.get(id) ?? 0) + 1) }
  return m
}
const toProblem = (d: PDoc, assigned: number): Problem => ({
  id: d.code ?? d.id, title: d.title, subject: d.subject, topic: d.topic, tags: d.tags ?? [], difficulty: d.difficulty, marks: d.marks, status: d.status,
  statement: d.statement ?? '', inputFormat: d.inputFormat ?? '', outputFormat: d.outputFormat ?? '', constraints: d.constraints ?? '',
  examples: (d.examples ?? []).map((x) => ({ id: x.id ?? newRowId(), input: x.input ?? '', output: x.output ?? '', explanation: x.explanation ?? '' })),
  tests: (d.tests ?? []).map((x) => ({ id: x.id ?? newRowId(), input: x.input ?? '', output: x.output ?? '', hidden: x.hidden ?? true, weight: x.weight ?? 1 })),
  timeMs: d.timeMs ?? 1000, memMb: d.memMb ?? 256, timeComplexity: d.timeComplexity ?? 'O(n)', spaceComplexity: d.spaceComplexity ?? 'O(1)', languages: d.languages ?? [], partial: d.partial ?? true,
  quality: { enabled: d.quality?.enabled ?? true, criteria: d.quality?.criteria ?? [], weightPct: d.quality?.weightPct ?? 0 }, reference: { enabled: d.reference?.enabled ?? false, lang: d.reference?.lang ?? 'Java', code: d.reference?.code ?? '' },
  ai: d.ai ?? 'concept', aiLimit: d.aiLimit ?? 3, assigned, acceptance: d.stats?.acceptance ?? null, attempts: d.stats?.attempts ?? null, solveMin: d.stats?.solveMin ?? null, modified: d.updatedAt,
})

export async function findProblems(): Promise<Problem[]> {
  const payload = await payloadClient()
  const [{ docs }, counts] = await Promise.all([payload.find({ collection: 'problems', ...ANON, depth: 0, pagination: false, sort: '-updatedAt' }), assignedCounts()])
  return docs.map((d) => toProblem(d, counts.get(d.id) ?? 0))
}
export async function findProblem(code: string): Promise<Problem | null> {
  const payload = await payloadClient()
  const [{ docs }, counts] = await Promise.all([payload.find({ collection: 'problems', ...ANON, depth: 0, limit: 1, where: { code: { equals: code } } }), assignedCounts()])
  return docs[0] ? toProblem(docs[0], counts.get(docs[0].id) ?? 0) : null
}
export async function findPublishedProblemSummaries(): Promise<ProblemSummary[]> {
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'problems', ...ANON, depth: 0, pagination: false, sort: 'code', where: { status: { equals: 'Published' } } })
  return docs.map((d) => ({ id: d.code ?? d.id, title: d.title, topic: d.topic, subject: d.subject, difficulty: d.difficulty, marks: d.marks, tests: d.tests?.length ?? 0, statement: d.statement ?? '', acceptance: d.stats?.acceptance ?? null, solveMin: d.stats?.solveMin ?? null }))
}
