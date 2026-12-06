import type { Student as StDoc } from '@/payload-types'
import { ANON, payloadClient } from '../shared/request'
import type { StudentSummary } from './types'

/* Data source for the roster: the Payload `students` collection (seeded). Only api.ts calls this. */
const toStudent = (d: StDoc): StudentSummary => ({ id: d.id, name: d.name, rollNo: d.rollNo, branch: d.branch, semester: d.semester, group: d.group, academicYear: d.academicYear })

export async function findActiveStudents(): Promise<StudentSummary[]> {
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'students', ...ANON, depth: 0, pagination: false, sort: 'rollNo', where: { active: { equals: true } } })
  return docs.map(toStudent)
}
