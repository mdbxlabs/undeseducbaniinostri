import rawFurnizori from '../ai-furnizori.json' with { type: 'json' }
import rawPolitici from '../politici.json' with { type: 'json' }
import raw from '../sources.json' with { type: 'json' }
import { furnizoriSchema } from './ai-furnizori'
import { politiciSchema } from './politici'
import { registrySchema } from './schema'

export * from './ai-furnizori'
export * from './politici'
export * from './schema'

/** Registrul validat la încărcare: o eroare aici oprește build-ul, nu ajunge în pagină. */
export const sources = registrySchema.parse(raw).sources

/** Politicile de acces și reutilizare, validate la fel. */
export const resources = politiciSchema.parse(rawPolitici).resources

/** Furnizorii de modele evaluați; niciunul nu este activat fără verificare completă. */
export const aiProviders = furnizoriSchema.parse(rawFurnizori).providers
