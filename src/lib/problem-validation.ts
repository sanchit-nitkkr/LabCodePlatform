import type { Problem } from '@/services/assignments/types'

export type Errors = Record<string, string>
/** Shared by the editor (live feedback), the Server Action and the collection hook. `others` = titles of other problems. */
export function validateProblem(d: Pick<Problem, 'id' | 'title' | 'marks' | 'statement' | 'inputFormat' | 'outputFormat' | 'examples' | 'tests' | 'timeMs' | 'memMb' | 'languages' | 'reference' | 'ai' | 'aiLimit'>, others: { id: string; title: string }[] = []): Errors {
  const e: Errors = {}
  const t = d.title.trim()
  if (t.length < 3) e.title = 'Enter a title of at least 3 characters.'
  else if (t.length > 80) e.title = 'Keep the title under 80 characters.'
  else if (others.some((p) => p.id !== d.id && p.title.trim().toLowerCase() === t.toLowerCase())) e.title = 'A problem with this title already exists in the library.'
  if (!Number.isInteger(d.marks) || d.marks < 1 || d.marks > 100) e.marks = 'Enter whole marks between 1 and 100.'
  if (d.statement.trim().length < 30) e.statement = 'Describe the problem in at least 30 characters.'
  if (!d.inputFormat.trim()) e.inputFormat = 'Describe how the input is formatted.'
  if (!d.outputFormat.trim()) e.outputFormat = 'Describe what the program must print.'
  if (!d.examples.length) e.examples = 'Add at least one example.'
  d.examples.forEach((x) => { if (!x.input.trim()) e[`ex-${x.id}-input`] = 'Example input is required.'; if (!x.output.trim()) e[`ex-${x.id}-output`] = 'Expected output is required.' })
  if (d.tests.length < 3) e.tests = `Add at least 3 test cases (you have ${d.tests.length}).`
  else if (!d.tests.some((x) => x.hidden)) e.tests = 'Include at least one hidden test case.'
  else if (!d.tests.some((x) => !x.hidden)) e.tests = 'Include at least one public test case so students can check their approach.'
  d.tests.forEach((x) => { if (!x.input.trim()) e[`tc-${x.id}-input`] = 'Input is empty.'; if (!x.output.trim()) e[`tc-${x.id}-output`] = 'Expected output is empty.'; if (!(x.weight > 0)) e[`tc-${x.id}-weight`] = 'Weight must be above 0.' })
  if (!(d.timeMs >= 100 && d.timeMs <= 10000)) e.timeMs = 'Enter 100–10,000 ms.'
  if (!(d.memMb >= 16 && d.memMb <= 1024)) e.memMb = 'Enter 16–1,024 MB.'
  if (!d.languages.length) e.languages = 'Allow at least one language.'
  if (d.reference.enabled && d.reference.code.trim().length < 10) e.reference = 'Paste the reference solution, or turn this off.'
  if (d.ai === 'limited' && !(Number.isInteger(d.aiLimit) && d.aiLimit >= 1 && d.aiLimit <= 20)) e.aiLimit = 'Enter 1–20 requests per student.'
  return e
}
