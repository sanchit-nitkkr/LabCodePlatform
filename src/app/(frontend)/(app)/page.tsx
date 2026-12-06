import { Overview } from '@/components/Overview'
import { getDashboardOverview } from '@/services/dashboard/api'

// Operational data (live counters, schedule) changes on every action: render at request time.
export const dynamic = 'force-dynamic'

export default async function OverviewPage() {
  return <Overview data={await getDashboardOverview()} />
}
