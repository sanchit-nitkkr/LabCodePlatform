import { ProblemLibrary } from '@/components/ProblemLibrary'
import { getCourseCatalog } from '@/services/courses/api'
import { getProblems } from '@/services/assignments/api'

export const dynamic = 'force-dynamic'
export default async function ProblemsPage() {
  const [problems, catalog] = await Promise.all([getProblems(), getCourseCatalog()])
  return <ProblemLibrary problems={problems} catalog={catalog} />
}
