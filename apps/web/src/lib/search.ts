import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { findEntities } from './entities'
import { findLocalities } from './local-budgets'

export const siteSearchInput = z.object({ q: z.string().trim().min(2).max(80) })

export const searchSite = createServerFn({ method: 'GET' })
  .validator(siteSearchInput)
  .handler(async ({ data }) => {
    const [localities, institutions] = await Promise.all([
      findLocalities(data.q, 6),
      findEntities(data.q, 6),
    ])
    return { localities, institutions }
  })
