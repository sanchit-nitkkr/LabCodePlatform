import { findProblem, findProblems, findPublishedProblemSummaries } from './repository'
import type { Problem, ProblemChoice, ProblemSummary } from './types'

/** GET /problems: newest edits first. */
export async function getProblems(): Promise<Problem[]> {
  return findProblems()
}
/** GET /problems/:code. Null when the code does not exist. */
export async function getProblem(code: string): Promise<Problem | null> {
  return findProblem(code)
}
/** GET /problems?status=Published, ordered by code. */
export async function getPublishedProblems(): Promise<ProblemSummary[]> {
  return findPublishedProblemSummaries()
}
/** GET /problems?fields=id,title: used to detect duplicate titles in the editor. */
export async function getProblemChoices(): Promise<ProblemChoice[]> {
  return (await findProblems()).map((p) => ({ id: p.id, title: p.title }))
}
