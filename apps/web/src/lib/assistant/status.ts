import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { assistantEnabled } from './agent'

export const assistantStatus = createServerFn({ method: 'GET' }).handler(async () => ({
  enabled: assistantEnabled(),
}))
export const assistantStatusQuery = queryOptions({
  queryKey: ['assistant-status'],
  queryFn: () => assistantStatus(),
  staleTime: 300_000,
})
