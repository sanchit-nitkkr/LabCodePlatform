import { cache } from 'react'
import { getPayloadClient } from '@/lib/payload'

/** Access modes for the Payload-backed data source. Public reads run as the anonymous visitor; writes are trusted server work. */
export const ANON = { overrideAccess: false } as const
export const SYS = { overrideAccess: true } as const
export const payloadClient = cache(getPayloadClient)
