import { Students } from '@/components/Students'
import { getLabAnalytics } from '@/services/students/api'

// The roster and lab results change as sessions end, so this reads at request time.
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Students · LabCode' }
export default async function StudentsPage() {
  return <Students data={await getLabAnalytics()} />
}
