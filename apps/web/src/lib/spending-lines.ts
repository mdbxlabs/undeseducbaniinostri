import { m } from '../paraglide/messages.js'

/** Rânduri de cheltuieli din raportul MF: cheie (sau prefix de cheie) → etichetă. */
export const SPENDING: [string, () => string][] = [
  ['cheltuieli.asistenta_sociala', m.line_asistenta],
  ['cheltuieli.cheltuieli_de_personal', m.line_personal],
  ['cheltuieli.bunuri_si_servicii', m.line_bunuri],
  ['cheltuieli.dobanzi', m.line_dobanzi],
  ['cheltuieli.proiecte_cu_finantare_din_fonduri_externe_nerambursabile', m.line_proiecte_ue],
  ['cheltuieli.proiecte_cu_finantare_din_sumele_reprezentand_asistenta', m.line_pnrr_granturi],
  [
    'cheltuieli.proiecte_cu_finantare_din_sumele_aferente_componentei_de_imprumut',
    m.line_pnrr_imprumut,
  ],
  ['cheltuieli.cheltuieli_de_capital', m.line_capital],
  ['cheltuieli.alte_transferuri', m.line_alte_transferuri],
  ['cheltuieli.subventii', m.line_subventii],
  ['cheltuieli.alte_cheltuieli', m.line_alte_cheltuieli],
]
