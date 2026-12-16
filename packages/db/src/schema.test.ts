import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as schema from './schema'

// Testele rulează pe o bază de date temporară. Fără TEST_DATABASE_URL (server Postgres) sunt sărite.
const adminUrl = process.env.TEST_DATABASE_URL
const dbName = `udbn_test_${randomUUID().slice(0, 8)}`

describe.skipIf(!adminUrl)('schema', () => {
  let admin: ReturnType<typeof postgres>
  let client: ReturnType<typeof postgres>
  let db: ReturnType<typeof drizzle<typeof schema>>

  beforeAll(async () => {
    admin = postgres(adminUrl as string, { max: 1 })
    await admin.unsafe(`create database ${dbName}`)
    const url = new URL(adminUrl as string)
    url.pathname = `/${dbName}`
    client = postgres(url.toString(), { max: 1, onnotice: () => {} })
    db = drizzle(client, { schema })
    await migrate(db, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname })
  })

  afterAll(async () => {
    await client?.end()
    await admin?.unsafe(`drop database if exists ${dbName}`)
    await admin?.end()
  })

  const okFetch = {
    sourceId: 'eurostat-cofog',
    url: 'https://example.invalid/x',
    status: 'ok' as const,
    sha256: 'a'.repeat(64),
    license: 'CC BY 4.0',
    parserVersion: 'test',
  }

  async function anyFetchId() {
    const [f] = await db.select().from(schema.sourceFetches).limit(1)
    if (!f) throw new Error('nicio descărcare în baza de test')
    return f.id
  }

  it('respinge o descărcare reușită fără hash', async () => {
    await expect(
      db.insert(schema.sourceFetches).values({ ...okFetch, sha256: null }),
    ).rejects.toThrow()
  })

  it('respinge o eroare fără mesaj', async () => {
    await expect(
      db.insert(schema.sourceFetches).values({ ...okFetch, status: 'eroare', sha256: null }),
    ).rejects.toThrow()
  })

  it('păstrează sumele exact, fără erori de virgulă mobilă', async () => {
    await db.insert(schema.sourceFetches).values(okFetch)
    await db.insert(schema.institutions).values({ cui: '4305857', name: 'Instituție test' })
    await db.insert(schema.budgetExecution).values({
      institutionCui: '4305857',
      periodEnd: '2026-06-30',
      functionalCode: '51.02',
      economicCode: '10',
      measure: 'plati',
      amount: '12345678901234.57',
      fetchId: await anyFetchId(),
    })
    const [row] = await db.select().from(schema.budgetExecution)
    expect(row?.amount).toBe('12345678901234.57')
  })

  it('nu acceptă același fapt de două ori, nici cu sursa de finanțare lipsă', async () => {
    await expect(
      db.insert(schema.budgetExecution).values({
        institutionCui: '4305857',
        periodEnd: '2026-06-30',
        functionalCode: '51.02',
        economicCode: '10',
        measure: 'plati',
        amount: '1.00',
        fetchId: await anyFetchId(),
      }),
    ).rejects.toThrow()
  })

  it('aceeași linie cu altă măsură este un fapt diferit', async () => {
    await db.insert(schema.budgetExecution).values({
      institutionCui: '4305857',
      periodEnd: '2026-06-30',
      functionalCode: '51.02',
      economicCode: '10',
      measure: 'credite_definitive',
      amount: '1.00',
      fetchId: await anyFetchId(),
    })
  })

  it('respinge un CUI care nu e numeric', async () => {
    await expect(
      db.insert(schema.institutions).values({ cui: 'RO123', name: 'x' }),
    ).rejects.toThrow()
  })

  it('COFOG: lipsa valorii rămâne NULL', async () => {
    await db.insert(schema.cofogExpenditure).values({
      geo: 'RO',
      year: 2024,
      sector: 'S13',
      cofog: 'GF07',
      naItem: 'TE',
      unit: 'MIO_NAC',
      value: null,
      fetchId: await anyFetchId(),
    })
    const [row] = await db.select().from(schema.cofogExpenditure)
    expect(row?.value).toBeNull()
  })
})
