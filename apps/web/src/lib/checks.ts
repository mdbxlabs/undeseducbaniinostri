import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

export type SignalGroup = { id: 'empty' | 'header' | 'other'; count: number; examples: string[] }
export type Checks = {
  verified: number
  total: number
  pending: { id: string; name: string }[]
  groups: SignalGroup[]
  cofogSignals: string[]
}

const classify = (s: string): SignalGroup['id'] =>
  s.includes('rând gol ignorat') ? 'empty' : s.includes('codul scris') ? 'header' : 'other'

type Signals = { signals?: string[] }
const localSignals = snapshot('bugete-locale.json', (raw: Signals) => raw.signals ?? [])
const cofogSignals = snapshot('cofog.json', (raw: Signals) => raw.signals ?? [])

export async function loadChecks(): Promise<Checks> {
  const [local, cofog] = await Promise.all([localSignals(), cofogSignals()])
  const groups = new Map<SignalGroup['id'], SignalGroup>()
  for (const s of local) {
    const id = classify(s)
    const g = groups.get(id) ?? { id, count: 0, examples: [] }
    g.count++
    if (g.examples.length < 8) g.examples.push(s)
    groups.set(id, g)
  }
  const real = sources.filter((s) => s.status !== 'planificat')
  const verified = real.filter((s) => isSourceActive(s.id))
  return {
    verified: verified.length,
    total: real.length,
    pending: real.filter((s) => !isSourceActive(s.id)).map((s) => ({ id: s.id, name: s.name.ro })),
    groups: [...groups.values()].sort((a, b) => b.count - a.count),
    cofogSignals: cofog,
  }
}

export const getChecks = createServerFn({ method: 'GET' }).handler(() => loadChecks())
export const checksQuery = queryOptions({ queryKey: ['checks'], queryFn: () => getChecks() })
