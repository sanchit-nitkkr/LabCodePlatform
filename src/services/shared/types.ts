/** Types shared by every service module. They describe API contracts, never mock or UI details. */

export type Diff = 'Easy' | 'Medium' | 'Hard'
export type AiMode = 'disabled' | 'concept' | 'debug' | 'limited'

/** Field-level validation messages keyed by field name. `_form` carries an error for the whole request. */
export type FieldErrors = Record<string, string>

/** Result of every mutating call (create, update, delete, state transition). `T` holds the extra success fields. */
export type ActionResult<T = unknown> = ({ ok: true } & T) | { ok: false; errors: FieldErrors; message?: string }
