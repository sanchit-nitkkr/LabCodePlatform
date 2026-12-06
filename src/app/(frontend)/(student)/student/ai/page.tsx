import { AiPage } from '@/components/student/AiPage'
import { getViewAsRoll } from '@/lib/student-session'
import { getStudentAiRequests } from '@/services/students/api'

export const metadata = { title: 'AI assistance · LabCode' }
export default async function StudentAiPage() {
  const { requests } = await getStudentAiRequests(await getViewAsRoll())
  return <AiPage requests={requests} />
}
