import { Reports } from '@/components/Reports'
import { getLabAnalytics } from '@/services/students/api'

// Reports read completed lab results at request time so they stay current as sessions end.
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Reports & Analytics · LabCode' }
export default async function ReportsPage() {
  return <Reports data={await getLabAnalytics()} />
}
