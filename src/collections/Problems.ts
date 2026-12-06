import { ValidationError, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'
import { COURSE_CATALOG as C } from '../services/courses/data'
import type { Problem } from '../services/assignments/types'
import { validateProblem } from '../lib/problem-validation'

const opts = (a: readonly string[]) => a.map((v) => ({ label: v, value: v }))

/** Public code like LC-117 is the stable, human-facing ID used in URLs. */
const assignCode: CollectionBeforeValidateHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || !data || data.code) return data
  const { docs } = await req.payload.find({ collection: 'problems', limit: 1, sort: '-code', depth: 0, select: { code: true }, overrideAccess: true, req })
  const n = Number(String(docs[0]?.code ?? 'LC-100').slice(3)) || 100
  return { ...data, code: `LC-${n + 1}` }
}

/** Durable invariant: a Published problem must be complete, regardless of which client wrote it. */
const requireCompleteWhenPublished: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const merged = { ...(originalDoc ?? {}), ...data }
  if (merged.status !== 'Published') return data
  const p = {
    id: merged.code ?? '', title: merged.title ?? '', marks: merged.marks ?? 0, statement: merged.statement ?? '', inputFormat: merged.inputFormat ?? '', outputFormat: merged.outputFormat ?? '',
    examples: (merged.examples ?? []).map((x: any, i: number) => ({ id: x.id ?? String(i), input: x.input ?? '', output: x.output ?? '', explanation: x.explanation ?? '' })),
    tests: (merged.tests ?? []).map((x: any, i: number) => ({ id: x.id ?? String(i), input: x.input ?? '', output: x.output ?? '', hidden: !!x.hidden, weight: x.weight ?? 0 })),
    timeMs: merged.timeMs ?? 0, memMb: merged.memMb ?? 0, languages: merged.languages ?? [], reference: { enabled: !!merged.reference?.enabled, lang: merged.reference?.lang ?? 'Java', code: merged.reference?.code ?? '' },
    ai: merged.ai ?? 'concept', aiLimit: merged.aiLimit ?? 3,
  } satisfies Pick<Problem, 'id' | 'title' | 'marks' | 'statement' | 'inputFormat' | 'outputFormat' | 'examples' | 'tests' | 'timeMs' | 'memMb' | 'languages' | 'reference' | 'ai' | 'aiLimit'>
  const errs = validateProblem(p)
  const first = Object.entries(errs)
  if (first.length) throw new ValidationError({ collection: 'problems', errors: first.slice(0, 5).map(([path, message]) => ({ path, message })), req })
  return data
}

export const Problems: CollectionConfig = {
  slug: 'problems',
  labels: { singular: 'Problem', plural: 'Problems' },
  admin: { group: 'Lab operations', useAsTitle: 'title', defaultColumns: ['code', 'title', 'difficulty', 'subject', 'status', 'updatedAt'], listSearchableFields: ['code', 'title', 'topic'] },
  // The teacher workspace has no login yet: reads are public to the app, writes go through validated Server Actions.
  access: { read: () => true, create: ({ req }) => !!req.user, update: ({ req }) => !!req.user, delete: ({ req }) => !!req.user },
  hooks: { beforeValidate: [assignCode], beforeChange: [requireCompleteWhenPublished] },
  fields: [
    { name: 'code', type: 'text', unique: true, index: true, admin: { position: 'sidebar', readOnly: true, description: 'Auto-assigned, e.g. LC-117' } },
    { name: 'title', type: 'text', required: true, unique: true, minLength: 3, maxLength: 80 },
    { name: 'status', type: 'select', required: true, defaultValue: 'Draft', options: opts(['Published', 'Draft', 'Archived']), index: true, admin: { position: 'sidebar' } },
    { type: 'row', fields: [
      { name: 'subject', type: 'select', required: true, options: opts(C.subjects), index: true },
      { name: 'topic', type: 'select', required: true, options: opts(C.topics), index: true },
    ] },
    { type: 'row', fields: [
      { name: 'difficulty', type: 'select', required: true, options: opts(['Easy', 'Medium', 'Hard']), index: true },
      { name: 'marks', type: 'number', required: true, min: 1, max: 100, defaultValue: 10 },
    ] },
    { name: 'tags', type: 'text', hasMany: true },
    { name: 'statement', type: 'textarea', admin: { description: 'Markdown. Inline math with $…$.' } },
    { type: 'row', fields: [{ name: 'inputFormat', type: 'textarea' }, { name: 'outputFormat', type: 'textarea' }] },
    { name: 'constraints', type: 'textarea' },
    { name: 'examples', type: 'array', fields: [{ name: 'input', type: 'textarea' }, { name: 'output', type: 'textarea' }, { name: 'explanation', type: 'text' }] },
    { name: 'tests', type: 'array', labels: { singular: 'Test case', plural: 'Test cases' }, fields: [
      { name: 'input', type: 'textarea' }, { name: 'output', type: 'textarea' },
      { type: 'row', fields: [{ name: 'hidden', type: 'checkbox', defaultValue: true }, { name: 'weight', type: 'number', min: 1, defaultValue: 1 }] },
    ] },
    { type: 'collapsible', label: 'Evaluation', fields: [
      { type: 'row', fields: [{ name: 'timeMs', type: 'number', min: 100, max: 10000, defaultValue: 1000, admin: { description: 'Enforced execution time limit (ms)' } }, { name: 'memMb', type: 'number', min: 16, max: 1024, defaultValue: 256, admin: { description: 'Enforced memory limit (MB)' } }] },
      { type: 'row', fields: [{ name: 'timeComplexity', type: 'text', defaultValue: 'O(n)', admin: { description: 'Expected (advisory), never affects verdicts' } }, { name: 'spaceComplexity', type: 'text', defaultValue: 'O(1)' }] },
      { name: 'languages', type: 'select', hasMany: true, options: opts(C.languages), defaultValue: ['Java', 'Python', 'C++'] },
      { name: 'partial', type: 'checkbox', defaultValue: true, label: 'Partial scoring' },
      { name: 'quality', type: 'group', fields: [{ name: 'enabled', type: 'checkbox', defaultValue: true }, { name: 'criteria', type: 'select', hasMany: true, options: opts(C.problemQualityCriteria) }, { name: 'weightPct', type: 'number', min: 0, max: 20, defaultValue: 0 }] },
      { name: 'reference', type: 'group', fields: [{ name: 'enabled', type: 'checkbox', defaultValue: false }, { name: 'lang', type: 'select', options: opts(C.languages), defaultValue: 'Java' }, { name: 'code', type: 'textarea', admin: { description: 'Never shown to students' } }] },
    ] },
    { type: 'collapsible', label: 'AI assistance', fields: [
      { name: 'ai', type: 'select', defaultValue: 'concept', options: C.problemAiModes.map((m) => ({ label: m.t, value: m.v })) },
      { name: 'aiLimit', type: 'number', min: 1, max: 20, defaultValue: 3, admin: { condition: (_d, s) => s?.ai === 'limited' } },
    ] },
    { name: 'stats', type: 'group', admin: { description: 'Aggregate results from past sessions' }, fields: [
      { type: 'row', fields: [{ name: 'acceptance', type: 'number', min: 0, max: 100 }, { name: 'attempts', type: 'number', min: 0 }, { name: 'solveMin', type: 'number', min: 0 }] },
    ] },
  ],
}
