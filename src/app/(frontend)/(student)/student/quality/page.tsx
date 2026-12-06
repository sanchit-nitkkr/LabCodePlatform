import { Quality } from '@/components/student/Quality'
import { getViewAsRoll } from '@/lib/student-session'
import { getStudentCodeQuality } from '@/services/students/api'

export const metadata = { title: 'Code quality · LabCode' }
export default async function StudentQualityPage() {
  return <Quality quality={await getStudentCodeQuality(await getViewAsRoll())} />
}
