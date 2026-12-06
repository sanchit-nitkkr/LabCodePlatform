import type { Diff } from '../shared/types'

export type SubmissionStatus = 'Accepted' | 'Wrong answer' | 'Compile error' | 'Runtime error' | 'Time limit'
export type SourceView = {
  text: string
  /** Zero-based line flagged as the likely mistake, or -1 for none. */
  bugLine: number
  /** Explanation of the flagged line; empty when nothing is flagged. */
  note: string
}
export type TestCaseResult = { i: number; label: string; hidden: boolean; pass: boolean }

/** One attempt a student made in a lab. */
export type Submission = {
  id: string
  /** `YYYY-MM-DD HH:mm` */
  at: string
  lab: string; labId: string; pid: string; problem: string; diff: Diff
  /** Attempt number for this problem, starting at 1. */
  n: number
  status: SubmissionStatus
  passed: number; tests: number
  /** Milliseconds; 0 when the code did not run. */
  runtime: number
  source: SourceView
  /** Empty for compile errors, where no test ran. */
  testResults: TestCaseResult[]
  /** Compiler output for compile errors, otherwise null. */
  compileError: string | null
}
/** GET /students/:roll/submissions, newest first. */
export type StudentSubmissionsResponse = { roll: string; submissions: Submission[] }
