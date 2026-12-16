import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { cell, DIVISIONS, loadCofog } from '../cofog'
import { value as debtValue, loadDebt } from '../debt'
import { findEntities } from '../entities'
import { loadIndicators } from '../indicators'
import { findLocalities, loadLocality } from '../local-budgets'

// Ca în serverul MCP: în producție, doar sursele verificate de un om (MCP_PREVIEW=1 le arată marcate).
const PREVIEW = process.env.NODE_ENV !== 'production' || process.env.MCP_PREVIEW === '1'

const NOTE =
  'Sumele sunt text zecimal exact, în lei, dacă nu scrie altfel. null înseamnă lipsă, nu zero. Măsuri contabile diferite nu se adună.'

const unverified = (what: string) => ({
  disponibil: false,
  motiv: `Sursa pentru ${what} nu a fost încă verificată de un om, deci nu o folosim în răspunsuri.`,
})

export const cautaLocalitate = createTool({
  id: 'cauta_localitate',
  description:
    'Caută o localitate (UAT: municipiu, oraș, comună, sector) după nume. Întoarce id-ul de folosit în fisa_localitate.',
  inputSchema: z.object({ nume: z.string().min(2).max(80) }),
  execute: async ({ nume }) => ({ rezultate: await findLocalities(nume, 6) }),
})

export const fisaLocalitate = createTool({
  id: 'fisa_localitate',
  description:
    'Cifrele unei localități pentru un an: populație, cheltuieli, venituri, venituri proprii, cheltuieli pe locuitor. Sursa: bugetele locale (MDLPA) și INS.',
  inputSchema: z.object({
    id: z.string().max(40),
    an: z
      .string()
      .regex(/^\d{4}$/)
      .optional(),
  }),
  execute: async ({ id, an }) => {
    const d = await loadLocality({ id, an })
    if (!d) return { eroare: 'Localitate necunoscută.' }
    if (!d.verified && !PREVIEW) return unverified('bugetele locale')
    const pc = d.trend.find((t) => t.year === d.year)?.spendingPerCapita ?? null
    return {
      nume: d.entity.name,
      judet: d.entity.county,
      an: d.year,
      populatie: d.population?.value ?? null,
      cheltuieli_total_lei: d.spending,
      venituri_total_lei: d.revenue,
      venituri_proprii_lei: d.own,
      cheltuieli_pe_locuitor_lei: pc,
      pagina: `/localitati/${d.entity.id}`,
      nota: NOTE,
      verificata: d.verified,
    }
  },
})

export const cautaInstitutie = createTool({
  id: 'cauta_institutie',
  description:
    'Caută o instituție publică după nume sau cod fiscal (lista MF a entităților publice).',
  inputSchema: z.object({ interogare: z.string().min(2).max(80) }),
  execute: async ({ interogare }) => ({
    rezultate: (await findEntities(interogare, 6)).map((e) => ({
      ...e,
      pagina: `/institutii/${e.cui}`,
    })),
  }),
})

export const datoriePublica = createTool({
  id: 'datorie_publica',
  description:
    'Datoria publică, deficitul și dobânzile României pentru un an (implicit ultimul), cu media UE. Sursa: Eurostat.',
  inputSchema: z.object({ an: z.number().int().min(2000).max(2100).optional() }),
  execute: async ({ an }) => {
    const d = await loadDebt()
    if (!d.verified && !PREVIEW) return unverified('datoria publică')
    const years = d.years.filter((y) => debtValue(d, 'RO', 'GD', 'PC_GDP', y) !== null)
    const year = an && years.includes(an) ? an : years.at(-1)
    if (year === undefined) return { eroare: 'Nu există date.' }
    return {
      an: year,
      datorie_procent_pib: debtValue(d, 'RO', 'GD', 'PC_GDP', year),
      datorie_milioane_lei: debtValue(d, 'RO', 'GD', 'MIO_NAC', year),
      deficit_procent_pib: debtValue(d, 'RO', 'B9', 'PC_GDP', year),
      dobanzi_milioane_lei: debtValue(d, 'RO', 'D41PAY', 'MIO_NAC', year),
      datorie_ue_procent_pib: debtValue(d, 'EU27_2020', 'GD', 'PC_GDP', year),
      pagina: '/datorie',
      nota: 'Valorile pe an sunt revizuite la fiecare notificare. Deficitul negativ înseamnă deficit.',
      verificata: d.verified,
    }
  },
})

export const bugetPeFunctii = createTool({
  id: 'buget_pe_functii',
  description:
    'Cheltuielile publice ale României pe funcții (COFOG: protecție socială, sănătate, învățământ etc.) pentru un an, ca procent din total și din PIB. Sursa: Eurostat.',
  inputSchema: z.object({ an: z.number().int().min(1995).max(2100).optional() }),
  execute: async ({ an }) => {
    const d = await loadCofog()
    if (!d.verified && !PREVIEW) return unverified('cheltuielile pe funcții')
    const year = an && d.years.includes(an) ? an : d.years.at(-1)
    if (year === undefined) return { eroare: 'Nu există date.' }
    return {
      an: year,
      functii: DIVISIONS.map((code) => ({
        cod: code,
        procent_din_total: cell(d, 'RO', year, code, 'PC_TOT'),
        procent_din_pib: cell(d, 'RO', year, code, 'PC_GDP'),
        milioane_lei: cell(d, 'RO', year, code, 'MIO_NAC'),
      })),
      total_procent_pib: cell(d, 'RO', year, 'TOTAL', 'PC_GDP'),
      pagina: '/buget',
      nota: 'Codurile: GF01 servicii publice generale, GF02 apărare, GF03 ordine publică, GF04 afaceri economice, GF05 mediu, GF06 locuințe, GF07 sănătate, GF08 cultură, GF09 învățământ, GF10 protecție socială.',
      verificata: d.verified,
    }
  },
})

export const indicatorSocial = createTool({
  id: 'indicator_social',
  description:
    'Un indicator social sau economic al României comparat cu media UE și, la cerere, cu alte state membre, ca serie pe ani: arope (risc de sărăcie sau excluziune), risc_saracie, sanatate_cheltuieli, parasire_scoala, pensii_batranete, pil_locuitor (în PPS), inflatie, autostrazi_km (km de autostradă), decese_rutiere (la 100.000 de locuitori), autoturisme (la 1.000 de locuitori). Sursa: Eurostat.',
  inputSchema: z.object({
    indicator: z.enum([
      'arope',
      'risc_saracie',
      'sanatate_cheltuieli',
      'parasire_scoala',
      'pensii_batranete',
      'pil_locuitor',
      'autostrazi_km',
      'decese_rutiere',
      'autoturisme',
      'inflatie',
    ]),
    ani: z.number().int().min(2).max(30).optional(),
  }),
  execute: async ({ indicator, ani }) => {
    const d = await loadIndicators()
    if (!d.verified && !PREVIEW) return unverified('indicatorii sociali')
    const ind = d.indicators.find((i) => i.id === indicator)
    if (!ind) return { eroare: 'Indicatorul nu există în datele curente.' }
    const years = ind.years
      .filter((y) => ind.series.RO?.[String(y)]?.[0] != null)
      .slice(-(ani ?? 15))
    const pick = (geo: string) =>
      years.map((y) => ({ an: y, valoare: ind.series[geo]?.[String(y)]?.[0] ?? null }))
    return {
      indicator,
      unitate: ind.unit,
      serii: { RO: pick('RO'), UE: pick('EU27_2020') },
      pagina: `/${ind.theme}`,
      nota: 'Valoare null înseamnă lipsă, nu zero. Unitățile diferite nu se compară între indicatori.',
      verificata: d.verified,
    }
  },
})

export const assistantTools = {
  indicatorSocial,
  cautaLocalitate,
  fisaLocalitate,
  cautaInstitutie,
  datoriePublica,
  bugetPeFunctii,
}
