import { Monitoring, NoLiveSession } from '@/components/Monitoring'
import { getLiveMonitoring } from '@/services/sessions/api'

// Live operations read current session state on every request.
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Live monitoring · LabCode' }

export default async function MonitoringPage() {
  const live = await getLiveMonitoring()
  if (live.status === 'idle') return <NoLiveSession next={live.next} />
  return <Monitoring sessions={live.sessions} problems={live.problems} students={live.roster} />
}
