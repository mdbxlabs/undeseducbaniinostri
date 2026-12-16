/**
 * Proiectele, datele și uneltele altora pe care se sprijină site-ul. Fiecare intrare
 * spune ce folosim, sub ce licență și dacă e deja în site sau doar evaluată.
 * O copie neoficială nu e niciodată prezentată drept sursa oficială.
 */
export type Credit = {
  name: string
  by: string
  url: string
  license: string
  use: { ro: string; en: string }
  /** folosit: în site; prieten: proiect civic înrudit, cu care vrem să colaborăm */
  status: 'folosit' | 'prieten'
}

/** Proiectele prietene nu sunt surse ale cifrelor noastre: datele le luăm direct din sursa oficială. */
export const CREDITS: Credit[] = [
  {
    name: 'Rezultate Vot',
    by: 'Code for Romania',
    url: 'https://rezultatevot.ro',
    license: 'cod MPL-2.0; rezultatele sunt cele oficiale ale AEP',
    use: {
      ro: 'API-ul public pentru rezultatele alegerilor pe județ și pe localitate.',
      en: 'Public API for election results by county and municipality.',
    },
    status: 'folosit',
  },
  {
    name: 'GISCO',
    by: 'Eurostat',
    url: 'https://ec.europa.eu/eurostat/web/gisco',
    license: '© EuroGeographics pentru limitele administrative',
    use: {
      ro: 'Contururile regiunilor, județelor și UAT-urilor pentru hărți.',
      en: 'Outlines of regions, counties and municipalities for the maps.',
    },
    status: 'folosit',
  },
  {
    name: 'Bricolage Grotesque, Atkinson Hyperlegible Next',
    by: 'Mathieu Triay; Braille Institute',
    url: 'https://fonts.google.com',
    license: 'SIL Open Font License 1.1',
    use: { ro: 'Literele site-ului și ale logo-ului.', en: 'Typefaces of the site and the logo.' },
    status: 'folosit',
  },
  {
    name: 'TanStack, React, d3-geo, Drizzle, Tailwind',
    by: 'comunitățile open source',
    url: 'https://tanstack.com',
    license: 'MIT / ISC',
    use: { ro: 'Uneltele cu care e construit site-ul.', en: 'The tools the site is built with.' },
    status: 'folosit',
  },
  {
    name: 'romania-law',
    by: 'Lexifina',
    url: 'https://github.com/lexifina/romania-law',
    license: 'CC0 1.0; textele legilor nu sunt protejate (Legea 8/1996, art. 9)',
    use: {
      ro: 'Istoria fiecărei legi în git, articol cu articol, cu actul care a făcut fiecare modificare.',
      en: 'The history of every law in git, article by article, with the act behind each change.',
    },
    status: 'prieten',
  },
  {
    name: 'Parlamentul pe înțelesul tuturor',
    by: 'dmdafsm/parlament',
    url: 'https://github.com/dmdafsm/parlament',
    license: 'cod MIT; date de pe cdep.ro și senat.ro',
    use: {
      ro: 'Parlamentarii, voturile nominale, prezența și schimbările de partid.',
      en: 'Members of parliament, individual votes, attendance and party switching.',
    },
    status: 'prieten',
  },
  {
    name: 'destrajă.ro',
    by: 'Radu-Sebastian Amarie',
    url: 'https://destraja.ro',
    license: 'date CC BY 4.0; cod AGPL-3.0',
    use: {
      ro: 'Proiectele de lege și ordonanțele explicate pe înțeles, cu ce schimbă fiecare.',
      en: 'Bills and ordinances explained in plain words, with what each one changes.',
    },
    status: 'prieten',
  },
  {
    name: 'TransparentRO',
    by: 'aignat131/transparentro',
    url: 'https://github.com/aignat131/transparentro',
    license: 'de clarificat',
    use: {
      ro: 'Achizițiile din SEAP/SICAP, firmele și semnalele de verificat, pe județe.',
      en: 'SEAP/SICAP purchases, companies and signals to check, by county.',
    },
    status: 'prieten',
  },
]
