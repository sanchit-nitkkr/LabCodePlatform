import type { ActionResult, AiMode, Diff } from '../shared/types'

/* Programming problems ("assignments") that teachers author and attach to lab sessions. `id` is the public code (e.g. LC-101). */
export type { AiMode, Diff }
export type ProblemStatus = 'Published' | 'Draft' | 'Archived'
export type ProblemExample = { id: string; input: string; output: string; explanation: string }
export type ProblemTestCase = { id: string; input: string; output: string; hidden: boolean; weight: number }
export type ProblemQuality = { enabled: boolean; criteria: string[]; weightPct: number }
export type ProblemReference = { enabled: boolean; lang: string; code: string }

/** GET /problems and GET /problems/:code. Statistics are null until students have attempted the problem. */
export type Problem = {
  id: string; title: string; subject: string; topic: string; tags: string[]; difficulty: Diff; marks: number; status: ProblemStatus
  statement: string; inputFormat: string; outputFormat: string; constraints: string; examples: ProblemExample[]; tests: ProblemTestCase[]
  timeMs: number; memMb: number; timeComplexity: string; spaceComplexity: string; languages: string[]; partial: boolean
  quality: ProblemQuality; reference: ProblemReference
  ai: AiMode; aiLimit: number
  /** Number of non-draft, non-cancelled sessions that use this problem. */
  assigned: number
  /** Percent of submissions accepted, or null when there are none. */
  acceptance: number | null
  /** Average submissions per student, or null. */
  attempts: number | null
  /** Average minutes to solve, or null. */
  solveMin: number | null
  /** ISO timestamp of the last edit. */
  modified: string
}

/** GET /problems?status=Published: the lighter shape used when picking problems for a session. */
export type ProblemSummary = { id: string; title: string; topic: string; subject: string; difficulty: Diff; marks: number; tests: number; statement: string; acceptance: number | null; solveMin: number | null }

export type ProblemChoice = { id: string; title: string }

/** POST /problems (no `id`) and PUT /problems/:code take a `Problem` body plus this intent. */
export type SaveProblemIntent = 'draft' | 'publish'
export type ProblemResult = ActionResult<{ code: string; message?: string }>
