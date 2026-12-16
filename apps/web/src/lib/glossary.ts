import { m } from '../paraglide/messages.js'

/** Termenii tehnici folosiți pe site; fiecare are o definiție scurtă (tooltip) în `messages`. */
export const GLOSSARY = [
  { id: 'cofog', term: m.gl_cofog_term, def: m.gl_cofog_def },
  { id: 'pps', term: m.gl_pps_term, def: m.gl_pps_def },
  { id: 'arope', term: m.gl_arope_term, def: m.gl_arope_def },
  { id: 'hicp', term: m.gl_hicp_term, def: m.gl_hicp_def },
  { id: 'angajament', term: m.gl_angajament_term, def: m.gl_angajament_def },
  { id: 'plata', term: m.gl_plata_term, def: m.gl_plata_def },
  { id: 'credit', term: m.gl_credit_term, def: m.gl_credit_def },
  { id: 'executie', term: m.gl_executie_term, def: m.gl_executie_def },
  { id: 'consolidat', term: m.gl_consolidat_term, def: m.gl_consolidat_def },
  { id: 'locuitor', term: m.gl_locuitor_term, def: m.gl_locuitor_def },
  { id: 'mediana', term: m.gl_mediana_term, def: m.gl_mediana_def },
  { id: 'interval', term: m.gl_interval_term, def: m.gl_interval_def },
  { id: 'fara-date', term: m.gl_nodata_term, def: m.gl_nodata_def },
  { id: 'instantaneu', term: m.gl_snapshot_term, def: m.gl_snapshot_def },
  { id: 'verificata', term: m.gl_verified_term, def: m.gl_verified_def },
] as const

export type GlossaryId = (typeof GLOSSARY)[number]['id']

export const glossaryEntry = (id: GlossaryId) => GLOSSARY.find((g) => g.id === id)
