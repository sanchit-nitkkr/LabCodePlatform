import { SessionWizard } from '@/components/SessionWizard'
import { getPublishedProblems } from '@/services/assignments/api'
import { getCourseCatalog } from '@/services/courses/api'
import { getSessions } from '@/services/sessions/api'
import { getStudents } from '@/services/students/api'

export const dynamic = 'force-dynamic'
export default async function NewSessionPage() {
  const [problems, students, sessions, catalog] = await Promise.all([getPublishedProblems(), getStudents(), getSessions(), getCourseCatalog()])
  return <SessionWizard key="new" mode="create" problems={problems} students={students} sessions={sessions} catalog={catalog} />
}
