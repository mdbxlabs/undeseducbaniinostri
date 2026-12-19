import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { findDeputies } from './deputies'
import { findEntities } from './entities'
import { findBills } from './legislative'
import { findLocalities } from './local-budgets'
import { PREVIEW } from './preview'
import { findWinners } from './procurement'

export const siteSearchInput = z.object({ q: z.string().trim().min(2).max(80) })

/**
 * Căutarea unică din antet: localități, instituții, firme, deputați și inițiative legislative.
 * Fiecare grup vine din sursa lui; o sursă neverificată nu se caută în producție.
 */
export const searchSite = createServerFn({ method: 'GET' })
  .validator(siteSearchInput)
  .handler(async ({ data }) => {
    const [localities, institutions, firms, deputies, bills] = await Promise.all([
      findLocalities(data.q, 6),
      findEntities(data.q, 6),
      findWinners(data.q, 5, PREVIEW),
      findDeputies(data.q, 5, PREVIEW),
      findBills(data.q, 5, PREVIEW),
    ])
    return { localities, institutions, firms, deputies, bills }
  })
