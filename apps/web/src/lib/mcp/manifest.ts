import { createHash } from 'node:crypto'
import { authorizeSource, resources, resourcesOf, sources } from '@udbn/registry'

/** Însoțește fiecare export (CSV, JSON, MCP): de unde vin datele, sub ce condiții se reutilizează și ce s-a făcut cu ele. */
export type ExportManifest = {
  schemaVersion: 1
  dataset: string
  sourceId: string
  institution: string | null
  sourceUrl: string | null
  /** Licența declarată în registru; `null` când proiectul nu a ales încă una pentru date proprii. */
  license: string | null
  licenseId: string | null
  statutoryBasis: string | null
  attribution: string | null
  conditions: string[]
  recordCount: number
  sha256: string
  generatedAt: string
  transformations: string
}

export function exportManifest(
  d: { name: string; sourceId: string; description: string },
  rows: readonly unknown[],
  generatedAt: string = new Date().toISOString(),
): ExportManifest {
  const src = sources.find((s) => s.id === d.sourceId)
  const res = resourcesOf(resources, d.sourceId)[0]
  const decision = authorizeSource(resources, d.sourceId, 'redistribute')
  return {
    schemaVersion: 1,
    dataset: d.name,
    sourceId: d.sourceId,
    institution: src?.institution ?? null,
    sourceUrl: src?.url ?? null,
    license: src?.license ?? null,
    licenseId: res?.licenseId ?? null,
    statutoryBasis: res?.statutoryBasis ?? null,
    attribution: res?.attribution ?? null,
    conditions: decision.conditions,
    recordCount: rows.length,
    sha256: createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    generatedAt,
    transformations: d.description,
  }
}
