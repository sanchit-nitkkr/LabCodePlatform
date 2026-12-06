import type { CourseCatalog } from './types'
import { COURSE_CATALOG } from './data'

/** GET /courses/catalog */
export async function getCourseCatalog(): Promise<CourseCatalog> {
  return COURSE_CATALOG
}
