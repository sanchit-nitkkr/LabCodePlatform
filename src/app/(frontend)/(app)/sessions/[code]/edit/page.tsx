import { notFound, redirect } from 'next/navigation'
import { SessionWizard } from '@/components/SessionWizard'
import { getPublishedProblems } from '@/services/assignments/api'
import { getCourseCatalog } from '@/services/courses/api'
import { getSession, getSessions } from '@/services/sessions/api'
import { getStudents } from '@/services/students/api'

export const dynamic = 'force-dynamic'
export default async function EditSessionPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const session = await getSession(code)
  if (!session) notFound()
  if (session.status !== 'Draft' && session.status !== 'Upcoming') redirect(`/sessions/${code}`)
  const [problems, students, sessions, catalog] = await Promise.all([getPublishedProblems(), getStudents(), getSessions(), getCourseCatalog()])
  return <SessionWizard key={code} mode="edit" initial={session} problems={problems} students={students} sessions={sessions} catalog={catalog} />
}
