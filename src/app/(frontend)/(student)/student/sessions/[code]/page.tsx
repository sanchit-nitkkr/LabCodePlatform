import { SessionDetail } from '@/components/student/SessionDetail'
import { getViewAsRoll } from '@/lib/student-session'
import { getStudentFeedback } from '@/services/students/api'
import { getStudentSubmissions } from '@/services/submissions/api'

export const metadata = { title: 'Lab session · LabCode' }
export default async function StudentSessionPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const roll = await getViewAsRoll()
  const [{ submissions }, feedback] = await Promise.all([getStudentSubmissions(roll), getStudentFeedback(roll)])
  return <SessionDetail code={code} submissions={submissions} feedback={feedback} />
}
