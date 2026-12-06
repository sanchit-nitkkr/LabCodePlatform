import { notFound } from 'next/navigation'
import { ProblemLibrary } from '@/components/ProblemLibrary'
import { getCourseCatalog } from '@/services/courses/api'
import { getProblems } from '@/services/assignments/api'

export const dynamic = 'force-dynamic'
export default async function ProblemDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const [problems, catalog] = await Promise.all([getProblems(), getCourseCatalog()])
  if (!problems.some((p) => p.id === code)) notFound()
  return <ProblemLibrary problems={problems} viewCode={code} catalog={catalog} />
}
