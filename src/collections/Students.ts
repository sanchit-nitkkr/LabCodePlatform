import type { CollectionConfig } from 'payload'
import { COURSE_CATALOG as C } from '../services/courses/data'



const opts = (a: readonly string[]) => a.map((v) => ({ label: v, value: v }))

export const Students: CollectionConfig = {
  slug: 'students',
  labels: { singular: 'Student', plural: 'Students' },
  admin: { group: 'Lab operations', useAsTitle: 'name', defaultColumns: ['name', 'rollNo', 'branch', 'semester', 'group', 'academicYear'], listSearchableFields: ['name', 'rollNo', 'email'] },
  access: { read: () => true, create: ({ req }) => !!req.user, update: ({ req }) => !!req.user, delete: ({ req }) => !!req.user },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'rollNo', type: 'text', required: true, unique: true, index: true },
    { name: 'email', type: 'email' },
    { type: 'row', fields: [
      { name: 'academicYear', type: 'select', required: true, options: opts(C.academicYears), index: true },
      { name: 'branch', type: 'select', required: true, options: opts(C.branches), index: true },
      { name: 'semester', type: 'select', required: true, options: opts(C.semesters), index: true },
      { name: 'group', type: 'select', required: true, options: opts(C.groups), index: true },
    ] },
    { name: 'active', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
  ],
}
