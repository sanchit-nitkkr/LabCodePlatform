import { getStudentRecords } from '../students/api'
import { submissionsOf } from './mock/submissions'
import type { StudentSubmissionsResponse } from './types'

/** GET /students/:roll/submissions: every attempt the student made, newest first. */
export async function getStudentSubmissions(roll?: string): Promise<StudentSubmissionsResponse> {
  const { student, records } = await getStudentRecords(roll)
  return { roll: student.rollNo, submissions: submissionsOf(student.id, records) }
}
