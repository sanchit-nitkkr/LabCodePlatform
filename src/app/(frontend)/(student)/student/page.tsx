import { Overview } from '@/components/student/Overview'
import { getViewAsRoll } from '@/lib/student-session'
import { getStudentActivity, getStudentAiRequests, getStudentCodeQuality } from '@/services/students/api'

export const metadata = { title: 'My overview · LabCode' }
export default async function StudentOverviewPage() {
  const roll = await getViewAsRoll()
  const [activity, quality, aiRequests] = await Promise.all([getStudentActivity(roll), getStudentCodeQuality(roll), getStudentAiRequests(roll)])
  return <Overview activity={activity} quality={quality} aiRequests={aiRequests} />
}
