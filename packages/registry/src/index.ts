import rawPolitici from '../politici.json' with { type: 'json' }
import raw from '../sources.json' with { type: 'json' }
import { politiciSchema } from './politici'
import { registrySchema } from './schema'

export * from './politici'
export * from './schema'

/** Registrul validat la încărcare: o eroare aici oprește build-ul, nu ajunge în pagină. */
export const sources = registrySchema.parse(raw).sources

/** Politicile de acces și reutilizare, validate la fel. */
export const resources = politiciSchema.parse(rawPolitici).resources
