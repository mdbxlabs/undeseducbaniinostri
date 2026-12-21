import { m } from '../paraglide/messages.js'
import type { Indicator, Kind } from './local-budgets'

export const kindLabel: Record<Kind, () => string> = {
  municipiu: m.kind_municipiu,
  oras: m.kind_oras,
  comuna: m.kind_comuna,
  sector: m.kind_sector,
  judet: m.kind_judet,
}

export const indicatorLabel: Record<Indicator, () => string> = {
  cheltuieli_loc: m.ind_cheltuieli_loc,
  proprii_loc: m.ind_proprii_loc,
  pondere_proprii: m.ind_pondere_proprii,
  investitii_loc: m.ind_investitii_loc,
  personal_loc: m.ind_personal_loc,
}

export const functionLabel: Record<string, () => string> = {
  '50.02': m.fn_50_02,
  '59.02': m.fn_59_02,
  '65.02': m.fn_65_02,
  '66.02': m.fn_66_02,
  '67.02': m.fn_67_02,
  '68.02': m.fn_68_02,
  '70.02': m.fn_70_02,
  '74.02': m.fn_74_02,
  '80.02': m.fn_80_02,
  '81.02': m.fn_81_02,
  '83.02': m.fn_83_02,
  '84.02': m.fn_84_02,
  '87.02': m.fn_87_02,
}

export const economicLabel: Record<string, () => string> = {
  '10': m.ec_10,
  '20': m.ec_20,
  '30': m.ec_30,
  '57': m.ec_57,
  '70': m.ec_70,
}

export const kindGenitive: Record<Kind, () => string> = {
  municipiu: m.kindgen_municipiu,
  oras: m.kindgen_oras,
  comuna: m.kindgen_comuna,
  sector: m.kindgen_sector,
  judet: m.kindgen_judet,
}
