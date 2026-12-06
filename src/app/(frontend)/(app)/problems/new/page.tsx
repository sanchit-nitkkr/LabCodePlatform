import { ProblemEditor } from '@/components/ProblemEditor'
import { getCourseCatalog } from '@/services/courses/api'
import { getProblemChoices } from '@/services/assignments/api'

export const dynamic = 'force-dynamic'
export default async function NewProblemPage() {
  const [others, catalog] = await Promise.all([getProblemChoices(), getCourseCatalog()])
  return <ProblemEditor key="new" initial={null} others={others} catalog={catalog} />
}
