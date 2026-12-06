import type { ReactNode } from 'react'
import { StudentRoot } from '@/components/student/StudentShell'
import { getViewAsRoll } from '@/lib/student-session'
import { getStudentWorkspace } from '@/services/students/api'

// The student workspace reads the roster, labs and live session state on every request.
export const dynamic = 'force-dynamic'
export default async function StudentLayout({ children }: { children: ReactNode }) {
  return <StudentRoot ctx={await getStudentWorkspace(await getViewAsRoll())}>{children}</StudentRoot>
}
