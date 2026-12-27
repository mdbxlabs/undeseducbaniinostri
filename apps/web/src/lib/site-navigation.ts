import { m } from '../paraglide/messages.js'

/**
 * Structura site-ului: sursa unică pentru meniu, bara secțiunii, harta site-ului și teste.
 * Fiecare pagină publică stă într-o secțiune; paginile de serviciu sunt listate separat.
 */
export type NavPage = {
  href: string
  label: () => string
  note?: () => string
  /** Întrebarea la care răspunde pagina, pentru paginile de secțiune. */
  question?: () => string
}
export type NavSection = {
  id: string
  /** Pagina de intrare a secțiunii (prima pagină sau o pagină de prezentare). */
  href: string
  label: () => string
  lede?: () => string
  /** Prefixe de căi care aparțin secțiunii fără a fi în listă (ex. fișe de detaliu). */
  also?: readonly string[]
  pages: readonly NavPage[]
}

export const NAV: readonly NavSection[] = [
  {
    id: 'bani',
    href: '/bani',
    label: m.navs_money,
    lede: m.navs_money_lede,
    also: ['/localitati/'],
    pages: [
      { href: '/bani', label: m.navp_overview },
      { href: '/buget', label: m.nav_budget, note: m.navn_budget, question: m.q_buget },
      { href: '/executie', label: m.nav_execution, note: m.navn_execution, question: m.q_executie },
      { href: '/datorie', label: m.nav_debt, note: m.navn_debt, question: m.q_datorie },
      { href: '/posturi', label: m.pb_title, note: m.pb_nav_note, question: m.q_posturi },
      { href: '/fonduri', label: m.funds_title, note: m.navn_funds, question: m.q_fonduri },
      { href: '/autostrazi', label: m.mw_title, note: m.mw_nav_note, question: m.q_autostrazi },
      { href: '/drumuri', label: m.roads_title, note: m.roads_nav_note, question: m.q_drumuri },
      { href: '/localitati', label: m.nav_local, note: m.navn_local, question: m.q_localitati },
      { href: '/compara', label: m.cmp_title, note: m.cmp_nav_note, question: m.q_compara },
    ],
  },
  {
    id: 'societate',
    href: '/societate',
    label: m.navs_society,
    lede: m.soc_lede,
    pages: [
      { href: '/societate', label: m.navp_overview },
      { href: '/recente', label: m.rec_title, note: m.navn_recent, question: m.q_recente },
      {
        href: '/economie',
        label: m.soc_theme_economie_title,
        note: m.soc_theme_economie_lede,
        question: m.q_economie,
      },
      { href: '/costul-traiului', label: m.ct_title, note: m.ct_nav_note, question: m.q_costul },
      { href: '/resurse', label: m.rs_title, note: m.rs_nav_note, question: m.q_resurse },
      { href: '/paine', label: m.pn_title, note: m.pn_nav_note, question: m.q_paine },
      {
        href: '/mobilitate',
        label: m.soc_theme_mobilitate_title,
        note: m.soc_theme_mobilitate_lede,
        question: m.q_mobilitate,
      },
      {
        href: '/saracie',
        label: m.soc_theme_saracie_title,
        note: m.soc_theme_saracie_lede,
        question: m.q_saracie,
      },
      { href: '/justitie', label: m.ju_title, note: m.ju_nav_note, question: m.q_justitie },
      {
        href: '/sanatate',
        label: m.soc_theme_sanatate_title,
        note: m.soc_theme_sanatate_lede,
        question: m.q_sanatate,
      },
      {
        href: '/educatie',
        label: m.soc_theme_educatie_title,
        note: m.soc_theme_educatie_lede,
        question: m.q_educatie,
      },
      {
        href: '/pensii',
        label: m.soc_theme_pensii_title,
        note: m.soc_theme_pensii_lede,
        question: m.q_pensii,
      },
    ],
  },
  {
    id: 'politica',
    href: '/politica',
    label: m.navs_politics,
    lede: m.navs_politics_lede,
    also: ['/deputati/'],
    pages: [
      { href: '/politica', label: m.navp_overview },
      {
        href: '/legislativ',
        label: m.nav_legislative,
        note: m.navn_legislative,
        question: m.q_legislativ,
      },
      { href: '/alegeri', label: m.nav_elections, note: m.navn_elections, question: m.q_alegeri },
      { href: '/partide', label: m.nav_parties, note: m.navn_parties, question: m.q_partide },
      { href: '/camera', label: m.nav_cdep, note: m.navn_cdep, question: m.q_camera },
      { href: '/voturi', label: m.nav_voturi, note: m.navn_voturi, question: m.q_voturi },
    ],
  },
  {
    id: 'control',
    href: '/control',
    label: m.navs_control,
    lede: m.navs_control_lede,
    also: ['/firme/', '/institutii/'],
    pages: [
      { href: '/control', label: m.navp_overview },
      {
        href: '/achizitii',
        label: m.nav_procurement,
        note: m.navn_procurement,
        question: m.q_achizitii,
      },
      {
        href: '/achizitii-directe',
        label: m.da_title,
        note: m.da_nav_note,
        question: m.q_directe,
      },
      {
        href: '/contracte',
        label: m.nav_sicap,
        note: m.navn_sicap,
        question: m.q_contracte,
      },
      {
        href: '/institutii',
        label: m.nav_institutions,
        note: m.navn_institutions,
        question: m.q_institutii,
      },
      {
        href: '/de-verificat',
        label: m.chk_footer,
        note: m.navn_checks,
        question: m.q_de_verificat,
      },
      { href: '/date', label: m.footer_data, note: m.navn_data, question: m.q_date },
    ],
  },
  {
    id: 'ban',
    href: '/asistent',
    label: m.asst_name,
    pages: [
      { href: '/asistent', label: m.asst_name },
      { href: '/mcp', label: m.footer_mcp, note: m.mcp_nav },
    ],
  },
  {
    id: 'surse',
    href: '/surse',
    label: m.nav_sources,
    pages: [
      { href: '/surse', label: m.nav_sources },
      { href: '/starea-surselor', label: m.fresh_title, note: m.navn_fresh },
      { href: '/cum-citesti', label: m.read_title, note: m.navn_read },
      { href: '/glosar', label: m.gl_title, note: m.navn_gl },
      { href: '/metodologie', label: m.nav_method },
      { href: '/suport', label: m.sup_title },
      { href: '/confidentialitate', label: m.footer_privacy },
      { href: '/termeni', label: m.footer_terms },
    ],
  },
]

/** Descrierea unei pagini pentru motoare de căutare și rețele sociale: fraza din meniu, altfel cea generală. */
export function descriptionFor(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  for (const s of NAV) {
    const p = s.pages.find((x) => x.href === path)
    if (p?.note) return p.note()
    if (p && p.href === s.href && s.lede) return s.lede()
  }
  return m.meta_description()
}

/** Pagina de prezentare a unei secțiuni: nu se repetă în liste, titlul secțiunii duce la ea. */
export const isOverview = (p: NavPage): boolean => p.label === m.navp_overview

/** Pagini publice în afara secțiunilor: harta site-ului. */
export const SERVICE_PATHS = ['/harta'] as const

export const allNavPaths = (): string[] => [
  '/',
  ...new Set(NAV.flatMap((s) => s.pages.map((p) => p.href))),
  ...SERVICE_PATHS,
]

/** Secțiunea căreia îi aparține o cale: potrivire exactă, apoi prefix. */
export function sectionOf(pathname: string): NavSection | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  return (
    NAV.find((s) => s.pages.some((p) => p.href === path)) ??
    NAV.find((s) => s.also?.some((a) => path.startsWith(a)))
  )
}

/** Pagina curentă din secțiune: potrivire exactă sau cea mai lungă prefixare (fișe de detaliu). */
export function currentPage(pathname: string, section: NavSection): NavPage | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  const exact = section.pages.find((p) => p.href === path)
  if (exact) return exact
  return [...section.pages]
    .filter((p) => p.href !== '/' && path.startsWith(`${p.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]
}
