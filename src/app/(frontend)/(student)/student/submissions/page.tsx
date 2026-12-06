import { Submissions } from '@/components/student/Submissions'
import { getViewAsRoll } from '@/lib/student-session'
import { getStudentSubmissions } from '@/services/submissions/api'

export const metadata = { title: 'Submissions · LabCode' }
export default async function StudentSubmissionsPage() {
  const { submissions } = await getStudentSubmissions(await getViewAsRoll())
  return <Submissions rows={submissions} />
}
