import { sources } from '@udbn/registry'
import { isRedistributable, isSourceActive } from '../preview'
import { snapshot } from '../snapshot'

const readCofog = snapshot('cofog.json', (raw: typeof import('../../data/cofog.json')) => raw)
const readBgc = snapshot('bgc.json', (raw: typeof import('../../data/bgc.json')) => raw)
const readBugeteLocale = snapshot(
  'bugete-locale.json',
  (raw: typeof import('../../data/bugete-locale.json')) => raw,
)
const readEntitati = snapshot(
  'entitati.json',
  (raw: typeof import('../../data/entitati.json')) => raw,
)
const readAchizitiiTed = snapshot(
  'achizitii-ted.json',
  (raw: typeof import('../../data/achizitii-ted.json')) => raw,
)
const readSenatLegi = snapshot(
  'senat-legi.json',
  (raw: typeof import('../../data/senat-legi.json')) => raw,
)
const readIndicatori = snapshot(
  'indicatori.json',
  (raw: typeof import('../../data/indicatori.json')) => raw,
)

/** Un set de date expus prin MCP: rânduri plate, coloane descrise, sursă verificabilă. */
export type Dataset = {
  name: string
  description: string
  sourceId: string
  columns: Record<string, string>
  rows: () => Promise<Record<string, string | number | null>[]>
}

type Vote = { date: string; chamber: string; for: number; against: number; abstain: number }

// În dezvoltare (sau cu MCP_PREVIEW=1) servim și sursele neverificate, marcate ca atare.
export const PREVIEW = process.env.NODE_ENV !== 'production' || process.env.MCP_PREVIEW === '1'

export function isVerified(sourceId: string): boolean {
  return isSourceActive(sourceId)
}

/** Registrul propriu se oferă mereu; celelalte seturi, doar dacă politica sursei permite redistribuirea brută. */
export function canExport(sourceId: string): boolean {
  return sourceId === 'registru' || isRedistributable(sourceId)
}

export const DATASETS: Dataset[] = [
  {
    name: 'surse',
    description:
      'Registrul surselor oficiale: ce măsoară fiecare, ce nu măsoară, licența și starea verificării.',
    sourceId: 'registru',
    columns: {
      id: 'identificatorul sursei',
      institution: 'instituția',
      name: 'numele sursei',
      status: 'planificat | in-lucru | activ | suspendat',
      verifiedAt: 'data verificării umane (AAAA-LL-ZZ) sau null',
      measures: 'ce măsoară',
      notMeasured: 'ce nu măsoară',
      license: 'licența',
      url: 'pagina oficială',
    },
    rows: async () =>
      sources.map((s) => ({
        id: s.id,
        institution: s.institution,
        name: s.name.ro,
        status: s.status,
        verifiedAt: s.verifiedAt,
        measures: s.measures.ro,
        notMeasured: s.notMeasured.ro,
        license: s.license,
        url: s.url,
      })),
  },
  {
    name: 'cofog',
    description:
      'Cheltuielile administrației publice pe funcții (Eurostat gov_10a_exp): România, media UE și țări vecine.',
    sourceId: 'eurostat-cofog',
    columns: {
      geo: 'cod țară Eurostat (RO, EU27_2020 sau alt stat membru, de ex. IT, PL)',
      year: 'an',
      cofog: 'funcția COFOG (TOTAL, GF01…GF10)',
      unit: 'PC_GDP (% din PIB) | PC_TOT (% din total) | MIO_NAC (milioane lei sau euro)',
      value: 'valoare zecimală ca text; null = lipsă, nu zero',
    },
    rows: async () => {
      const d = await readCofog()
      return d.rows.map(([geo, year, cofog, unit, value]) => ({
        geo: geo as string,
        year: year as number,
        cofog: cofog as string,
        unit: unit as string,
        value: value as string | null,
      }))
    },
  },
  {
    name: 'executie_bgc',
    description:
      'Execuția lunară a bugetului general consolidat (Ministerul Finanțelor), cumulată de la 1 ianuarie, în milioane lei.',
    sourceId: 'mf-executie-bgc',
    columns: {
      period_end: 'ultima zi a perioadei (AAAA-LL-ZZ)',
      key: 'cheia rândului (secțiune.nume)',
      label: 'eticheta din raportul MF',
      amount: 'milioane lei, text zecimal',
      pct_gdp: '% din PIB, text zecimal',
    },
    rows: async () => {
      const d = await readBgc()
      return d.periods.flatMap((p) =>
        p.lines.map(([key, label, amount, pib]) => ({
          period_end: p.end,
          key: key as string,
          label: label as string,
          amount: amount as string | null,
          pct_gdp: pib as string | null,
        })),
      )
    },
  },
  {
    name: 'bugete_locale',
    description:
      'Veniturile și cheltuielile anuale ale fiecărei primării, sector și consiliu județean (MDLPA), în lei.',
    sourceId: 'mdlpa-bugete-locale-uat',
    columns: {
      id: 'identificator (cod SIRUTA, PMB-…, CJ-…)',
      name: 'nume',
      county: 'județ',
      kind: 'municipiu | oras | comuna | sector | judet',
      population:
        'populația după domiciliu la 1 ianuarie a anului (INS TEMPO); altfel cea din fișierul MDLPA; null = lipsă',
      year: 'an',
      key: 'indicator (venituri.total, economic.10, functional.65.02 …)',
      lei: 'valoare în lei, text zecimal; null = lipsă',
    },
    rows: async () => {
      const d = await readBugeteLocale()
      const byId = new Map(d.entities.map((e) => [e.id, e]))
      const out: Record<string, string | number | null>[] = []
      for (const [year, rows] of Object.entries(d.years)) {
        for (const [id, values] of Object.entries(rows)) {
          const e = byId.get(id) as
            | ((typeof d.entities)[number] & { populationByYear?: Record<string, number> })
            | undefined
          const population = e?.populationByYear?.[year] ?? e?.population ?? null
          values.forEach((lei, i) => {
            out.push({
              id,
              name: e?.name ?? null,
              county: e?.county ?? null,
              kind: e?.kind ?? null,
              population,
              year: Number(year),
              key: d.keys[i] as string,
              lei: lei as string | null,
            })
          })
        }
      }
      return out
    },
  },
  {
    name: 'institutii',
    description:
      'Lista entităților publice (Ministerul Finanțelor): cod fiscal, județ, localitate, ordonator principal.',
    sourceId: 'mf-lista-entitati-publice',
    columns: {
      cui: 'cod fiscal',
      name: 'denumire',
      county: 'județ',
      uat: 'localitate declarată',
      parent_cui: 'codul fiscal al ordonatorului principal',
      parent_name: 'ordonatorul principal',
    },
    rows: async () => {
      const d = await readEntitati()
      return d.rows.map(([cui, name, county, uat, parent_cui, parent_name]) => ({
        cui: cui ?? null,
        name: name ?? null,
        county: county ?? null,
        uat: uat ?? null,
        parent_cui: parent_cui ?? null,
        parent_name: parent_name ?? null,
      }))
    },
  },
  {
    name: 'achizitii_ted',
    description:
      'Anunțurile de atribuire TED cu cumpărător din România (din 2024). value = valoarea anunțului (BT-161); framework_value = plafonul acordurilor-cadru (BT-118), altă măsură, nu se adună. Câștigătorii nu au sume.',
    sourceId: 'ted-ro',
    columns: {
      pub: 'numărul de publicare TED',
      date: 'data publicării (AAAA-LL-ZZ)',
      type: 'tipul anunțului (can-standard, can-social …)',
      procedure: 'procedura',
      buyers: 'cumpărători, „nume (CUI)”, separați prin „; ”',
      winners: 'câștigători, „nume (CUI)”, separați prin „; ”',
      value: 'valoarea anunțului, text zecimal; null = lipsă',
      currency: 'moneda valorii',
      framework_value: 'plafonul acordurilor-cadru, text zecimal; null = nu e cazul sau lipsă',
      framework_currency: 'moneda plafonului',
    },
    rows: async () => {
      const d = await readAchizitiiTed()
      const fmt = (table: (string | null)[][], idx: number[]) =>
        idx
          .map((i) => {
            const [cui, name] = table[i] ?? [null, '']
            return cui ? `${name} (${cui})` : name
          })
          .join('; ')
      return d.notices.map((n) => {
        const r = n as unknown as [
          string,
          string,
          string,
          string | null,
          number[],
          number[],
          string | null,
          string | null,
          string | null,
          string | null,
        ]
        return {
          pub: r[0],
          date: r[1],
          type: r[2],
          procedure: r[3],
          buyers: fmt(d.buyers, r[4]),
          winners: fmt(d.winners, r[5]),
          value: r[6],
          currency: r[7],
          framework_value: r[8],
          framework_currency: r[9],
        }
      })
    },
  },
  {
    name: 'legi_senat',
    description:
      'Inițiativele legislative înregistrate la Senat: inițiatori, tip, stadiu, legea rezultată, ordonanța aprobată, voturile consemnate în fișă.',
    sourceId: 'senat-legis',
    columns: {
      id: 'numărul Senatului (L…/an)',
      cdep: 'numărul Camerei Deputaților (PLX…/an) sau null',
      title: 'titlul',
      kind: 'Proiect de lege | Propunere legislativă',
      initiator: 'guvern | parlamentari | cetateni | altul',
      initiators: 'inițiatorii, cum apar în fișă',
      urgent: 'procedură de urgență (true/false/null)',
      stage: 'stadiul, textul din fișă',
      registered: 'data înregistrării (AAAA-LL-ZZ)',
      law: 'legea rezultată, „nr/AAAA-LL-ZZ”, sau null',
      ordinance: 'ordonanța aprobată, „OUG nr/an” sau „OG nr/an”, sau null',
      votes: 'voturile finale consemnate, „cameră dată: pentru/contra/abțineri”',
    },
    rows: async () => {
      const d = await readSenatLegi()
      return d.bills.map((b) => ({
        id: b.id,
        cdep: b.cdep,
        title: b.title,
        kind: b.kind,
        initiator: b.initiator,
        initiators: b.initiators,
        urgent: b.urgent === null ? null : String(b.urgent),
        stage: b.stage,
        registered: b.registered,
        law: b.law ? `${b.law.number}/${b.law.date}` : null,
        ordinance: b.ordinance
          ? `${b.ordinance.emergency ? 'OUG' : 'OG'} ${b.ordinance.number}/${b.ordinance.year}`
          : null,
        votes: (b.votes as Vote[])
          .map((v) => `${v.chamber} ${v.date}: ${v.for}/${v.against}/${v.abstain}`)
          .join('; '),
      }))
    },
  },
  {
    name: 'indicatori_sociali',
    description:
      'Indicatori sociali Eurostat (sărăcie, sănătate, educație, pensii, economie) pentru România, media UE și vecini. Fiecare indicator are unitatea lui; nu se adună între ele.',
    sourceId: 'eurostat-indicatori',
    columns: {
      indicator:
        'arope | risc_saracie | sanatate_cheltuieli | parasire_scoala | pensii_batranete | pil_locuitor | inflatie | autostrazi_km | decese_rutiere | autoturisme | privare | saracie_copii | saracie_varstnici | saracie_in_munca | s80s20 | gini | incalzire | povara_locuinta | speranta | mort_infantila | medici | paturi | nevoi_medicale | din_buzunar | studii_superioare | neet | educatie_pib | dependenta_varstnici | speranta_65 | somaj | somaj_tineri | ocupare | pret_nivel | pret_alimente | dependenta_energie | masina_transport | autobuz_transport | tren_transport | fara_masina | masini_vechi | masini_electrice | cos_cp01 … cos_cp13',
      theme: 'saracie | sanatate | educatie | pensii | economie',
      dataset: 'setul Eurostat',
      unit: '% sau % din PIB',
      geo: 'cod țară Eurostat (RO, EU27_2020 sau alt stat membru, de ex. IT, PL)',
      year: 'an',
      value: 'valoare zecimală ca text; ani fără valoare lipsesc, nu sunt zero',
      flag: 'marcajul Eurostat (de ex. p = provizoriu) sau null',
    },
    rows: async () => {
      const d = await readIndicatori()
      return d.indicators.flatMap((i) =>
        Object.entries(i.series).flatMap(([geo, byYear]) =>
          Object.entries(byYear as Record<string, [string | null, string | null]>).map(
            ([year, [value, flag]]) => ({
              indicator: i.id,
              theme: i.theme,
              dataset: i.dataset,
              unit: i.unit,
              geo,
              year: Number(year),
              value,
              flag,
            }),
          ),
        ),
      )
    },
  },
]
