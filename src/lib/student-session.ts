import { cookies } from 'next/headers'

/** The prototype has no login, so the student workspace shows one student at a time, chosen with the "view as" control. */
export const STUDENT_COOKIE = 'lc-student'
export async function getViewAsRoll(): Promise<string | undefined> {
  return (await cookies()).get(STUDENT_COOKIE)?.value
}
