// Plain helpers shared by Server Actions (not a 'use server' module, so non-async exports are allowed).
export const str = (v: unknown, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '')
export const num = (v: unknown, d = NaN) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
export const bool = (v: unknown, d = false) => (typeof v === 'boolean' ? v : d)
export const oneOf = <T extends readonly string[]>(v: unknown, a: T, d: T[number]): T[number] => ((a as readonly string[]).includes(v as string) ? (v as T[number]) : d)
export const strArr = (v: unknown, max = 50, len = 200) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max).map((x) => x.slice(0, len)) : [])
export const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
export const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** Turn a Payload ValidationError (or any thrown error) into field errors the UI can render. */
export function toErrors(e: unknown): { errors: Record<string, string>; message: string } {
  const data = (e as { data?: { errors?: { path?: string; message?: string }[] } })?.data
  if (data?.errors?.length) {
    const errors: Record<string, string> = {}
    for (const x of data.errors) errors[x.path ?? '_form'] = x.message ?? 'Invalid value.'
    return { errors, message: data.errors[0].message ?? 'Validation failed.' }
  }
  return { errors: { _form: 'Something went wrong while saving. Please try again.' }, message: e instanceof Error ? e.message : 'Unexpected error' }
}
