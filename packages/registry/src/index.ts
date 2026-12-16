import raw from '../sources.json' with { type: 'json' }
import { registrySchema } from './schema'

export * from './schema'

/** Registrul validat la încărcare: o eroare aici oprește build-ul, nu ajunge în pagină. */
export const sources = registrySchema.parse(raw).sources
