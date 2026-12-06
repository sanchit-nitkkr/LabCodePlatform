import type { CourseCatalog } from '@/services/courses/types'
import type { Problem } from '@/services/assignments/types'

/* Presentation helpers for problems. The problem contracts themselves live in services/assignments/types. */
export const uid = () => Math.random().toString(36).slice(2, 9)
export const fmtDate = (iso: string) => (Date.now() - new Date(iso).getTime() < 90_000 ? 'Just now' : new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
/** An empty draft for the editor. Defaults for subject and topic come from the course catalog. */
export const blankProblem = (catalog: Pick<CourseCatalog, 'subjects' | 'topics'>): Problem => ({
  id: '', title: '', subject: catalog.subjects[0], topic: catalog.topics[0], tags: [], difficulty: 'Easy', marks: 10, status: 'Draft', statement: '', inputFormat: '', outputFormat: '', constraints: '',
  examples: [{ id: uid(), input: '', output: '', explanation: '' }], tests: [], timeMs: 1000, memMb: 256, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', languages: ['Java', 'Python', 'C++'], partial: true,
  quality: { enabled: true, criteria: ['Readability', 'Naming conventions'], weightPct: 0 }, reference: { enabled: false, lang: 'Java', code: '' }, ai: 'concept', aiLimit: 3,
  assigned: 0, acceptance: null, attempts: null, solveMin: null, modified: new Date().toISOString(),
})
