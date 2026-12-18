import { sql } from 'drizzle-orm'
import {
  bigserial,
  char,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

/**
 * Invariante (docs/PRINCIPII.md):
 * - banii sunt numeric, niciodată float;
 * - plăți, credite aprobate și angajamente sunt măsuri diferite (coloana `measure`);
 * - fiecare fapt are o descărcare-sursă (`fetch_id`) cu hash și licență;
 * - lipsa unei valori (NULL) nu este zero.
 */

// ---------------------------------------------------------------- proveniență

export const fetchStatus = pgEnum('fetch_status', ['ok', 'eroare', 'neschimbat'])

/** Chitanța fiecărei descărcări dintr-o sursă oficială. */
export const sourceFetches = pgTable(
  'source_fetches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sourceId: text('source_id').notNull(), // id din packages/registry/sources.json
    url: text('url').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
    status: fetchStatus('status').notNull(),
    httpStatus: smallint('http_status'),
    sha256: char('sha256', { length: 64 }),
    bytes: integer('bytes'),
    contentType: text('content_type'),
    license: text('license').notNull(),
    storagePath: text('storage_path'),
    parserVersion: text('parser_version').notNull(),
    error: text('error'),
    // corpul cererii POST (API-uri de căutare), JSON canonic; null pentru GET
    requestBody: text('request_body'),
  },
  (t) => [
    index('source_fetches_source_idx').on(t.sourceId, t.fetchedAt),
    check('sha256_hex', sql`${t.sha256} is null or ${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check('ok_has_hash', sql`${t.status} <> 'ok' or ${t.sha256} is not null`),
    check('error_has_message', sql`${t.status} <> 'eroare' or ${t.error} is not null`),
  ],
)

// ---------------------------------------------------------------- teritoriu și instituții

export const uatType = pgEnum('uat_type', ['judet', 'municipiu', 'oras', 'comuna', 'sector'])

/** Unități administrativ-teritoriale, după codul SIRUTA (INS). */
export const uats = pgTable(
  'uats',
  {
    siruta: integer('siruta').primaryKey(),
    name: text('name').notNull(),
    type: uatType('type').notNull(),
    countyCode: char('county_code', { length: 2 }).notNull(), // ex. CJ, B
    parentSiruta: integer('parent_siruta'),
    population: integer('population'),
    populationYear: smallint('population_year'),
  },
  (t) => [
    index('uats_county_idx').on(t.countyCode),
    check('population_has_year', sql`(${t.population} is null) = (${t.populationYear} is null)`),
  ],
)

/** Instituții publice identificate prin CUI. Un nume asemănător nu stabilește identitatea. */
export const institutions = pgTable(
  'institutions',
  {
    cui: text('cui').primaryKey(),
    name: text('name').notNull(),
    kind: text('kind'), // ex. primărie, spital, minister — din sursă, nu dedus
    siruta: integer('siruta').references(() => uats.siruta),
    parentCui: text('parent_cui'),
    firstSeenFetchId: uuid('first_seen_fetch_id').references(() => sourceFetches.id),
  },
  (t) => [check('cui_digits', sql`${t.cui} ~ '^[0-9]{2,10}$'`)],
)

// ---------------------------------------------------------------- buget

export const budgetMeasure = pgEnum('budget_measure', [
  'credite_initiale', // aprobat la început de an
  'credite_definitive', // după rectificări
  'angajamente',
  'plati', // bani ieșiți efectiv
  'cheltuieli_efective',
])

/** Execuția bugetară per instituție (Forexebug / Transparență bugetară). */
export const budgetExecution = pgTable(
  'budget_execution',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    institutionCui: text('institution_cui')
      .notNull()
      .references(() => institutions.cui),
    periodEnd: date('period_end').notNull(), // date cumulate de la 1 ianuarie până aici
    functionalCode: text('functional_code').notNull(), // clasificație funcțională
    economicCode: text('economic_code').notNull(), // clasificație economică
    fundingSource: text('funding_source'), // sursa de finanțare (A, D, E, G...)
    measure: budgetMeasure('measure').notNull(),
    amount: numeric('amount', { precision: 20, scale: 2 }).notNull(),
    currency: char('currency', { length: 3 }).notNull().default('RON'),
    fetchId: uuid('fetch_id')
      .notNull()
      .references(() => sourceFetches.id),
  },
  (t) => [
    unique('budget_execution_fact')
      .on(
        t.institutionCui,
        t.periodEnd,
        t.functionalCode,
        t.economicCode,
        t.fundingSource,
        t.measure,
      )
      // sursa de finanțare poate lipsi; două rânduri fără sursă sunt tot duplicate
      .nullsNotDistinct(),
    index('budget_execution_period_idx').on(t.periodEnd, t.measure),
  ],
)

/** Cheltuieli publice pe funcții (Eurostat gov_10a_exp), comparabile în UE. */
export const cofogExpenditure = pgTable(
  'cofog_expenditure',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    geo: char('geo', { length: 2 }).notNull(),
    year: smallint('year').notNull(),
    sector: text('sector').notNull(), // ex. S13 = administrația publică
    cofog: text('cofog').notNull(), // ex. GF07 = sănătate
    naItem: text('na_item').notNull(), // ex. TE = cheltuieli totale
    unit: text('unit').notNull(), // MIO_NAC, PC_GDP...
    value: numeric('value', { precision: 20, scale: 3 }), // NULL = lipsă, nu zero
    flag: text('flag'), // flag Eurostat: p = provizoriu, e = estimat...
    fetchId: uuid('fetch_id')
      .notNull()
      .references(() => sourceFetches.id),
  },
  (t) => [
    unique('cofog_fact').on(t.geo, t.year, t.sector, t.cofog, t.naItem, t.unit),
    check('year_range', sql`${t.year} between 1995 and 2100`),
  ],
)
