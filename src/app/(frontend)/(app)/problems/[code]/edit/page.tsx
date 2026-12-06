import { notFound } from 'next/navigation'
import { ProblemEditor } from '@/components/ProblemEditor'
import { getCourseCatalog } from '@/services/courses/api'
import { getProblem, getProblemChoices } from '@/services/assignments/api'

export const dynamic = 'force-dynamic'
export default async function EditProblemPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const [problem, others, catalog] = await Promise.all([getProblem(code), getProblemChoices(), getCourseCatalog()])
  if (!problem) notFound()
  return <ProblemEditor key={code} initial={problem} others={others} catalog={catalog} />
}
