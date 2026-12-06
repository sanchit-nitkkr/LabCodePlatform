import { SessionsPage } from '@/components/SessionsPage'
import { getCourseCatalog } from '@/services/courses/api'
import { getSessions } from '@/services/sessions/api'

export const dynamic = 'force-dynamic'
export default async function SessionsRoute() {
  const [sessions, catalog] = await Promise.all([getSessions(), getCourseCatalog()])
  return <SessionsPage sessions={sessions} catalog={catalog} />
}
