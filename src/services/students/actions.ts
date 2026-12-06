'use server'
import { cookies } from 'next/headers'
import { STUDENT_COOKIE } from '@/lib/student-session'
import { getStudents } from './api'

/** POST /students/view-as. Demo control: choose which student the workspace shows. A real deployment would use the signed-in student. */
export async function setViewAs(roll: string): Promise<{ ok: boolean; message?: string }> {
  if (typeof roll !== 'string' || roll.length > 20) return { ok: false, message: 'Choose a student from the list.' }
  const found = (await getStudents()).some((s) => s.rollNo === roll)
  if (!found) return { ok: false, message: 'That student could not be found.' }
  ;(await cookies()).set(STUDENT_COOKIE, roll, { path: '/', maxAge: 60 * 60 * 24 * 30, sameSite: 'none', secure: true, partitioned: true })
  return { ok: true }
}
