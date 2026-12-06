import { notFound } from 'next/navigation'
import { StudentProfile } from '@/components/StudentProfile'
import { getStudentSubmissions } from '@/services/submissions/api'
import { getLabAnalytics, getStudentAiRequests } from '@/services/students/api'

export const dynamic = 'force-dynamic'
export default async function StudentProfilePage({ params }: { params: Promise<{ roll: string }> }) {
  const { roll } = await params
  const data = await getLabAnalytics()
  if (!data.students.some((s) => s.rollNo === roll)) notFound()
  const [{ submissions }, { requests }] = await Promise.all([getStudentSubmissions(roll), getStudentAiRequests(roll)])
  return <StudentProfile data={data} roll={roll} submissions={submissions} aiRequests={requests} />
}
