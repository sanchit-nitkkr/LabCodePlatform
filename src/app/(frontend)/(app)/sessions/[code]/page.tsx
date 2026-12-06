import { notFound } from 'next/navigation'
import { SessionDetails } from '@/components/SessionDetails'
import { getCourseCatalog } from '@/services/courses/api'
import { getSessionDetails } from '@/services/sessions/api'

// Session state changes with every start, cancel or end, so details are read at request time.
export const dynamic = 'force-dynamic'
export default async function SessionDetailsPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const [details, catalog] = await Promise.all([getSessionDetails(code), getCourseCatalog()])
  if (!details) notFound()
  return <SessionDetails session={details.session} students={details.participants} inSec={details.startsInSec} catalog={catalog} />
}
