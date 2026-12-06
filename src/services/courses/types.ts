import type { AiMode } from '../shared/types'

/** A selectable option. `v` is the stored value, `t` the title shown to people, `d` an optional description. */
export type CatalogOption<V extends string = string> = { v: V; t: string; d?: string }

/** GET /courses/catalog: the reference lists used by every form and filter. */
export type CourseCatalog = {
  branches: string[]
  semesters: string[]
  groups: string[]
  academicYears: string[]
  teachers: string[]
  subjects: string[]
  topics: string[]
  languages: string[]
  timeComplexities: string[]
  spaceComplexities: string[]
  problemQualityCriteria: string[]
  problemAiModes: CatalogOption<AiMode>[]
  sessionAiModes: CatalogOption[]
  lateRules: CatalogOption[]
  resultVisibility: CatalogOption[]
}
