import { Link } from '@tanstack/react-router'
import { formatDecimal, formatPercent, shiftDecimal } from '../lib/decimal'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { Treemap } from './charts/treemap'
import { TrendLine } from './charts/trend-line'

type Json = Record<string, unknown>
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

const cofog: Record<string, () => string> = {
  GF01: m.cofog_GF01,
  GF02: m.cofog_GF02,
  GF03: m.cofog_GF03,
  GF04: m.cofog_GF04,
  GF05: m.cofog_GF05,
  GF06: m.cofog_GF06,
  GF07: m.cofog_GF07,
  GF08: m.cofog_GF08,
  GF09: m.cofog_GF09,
  GF10: m.cofog_GF10,
}

const indTitle: Record<string, () => string> = {
  arope: m.soc_arope_title,
  risc_saracie: m.soc_risc_saracie_title,
  sanatate_cheltuieli: m.soc_sanatate_cheltuieli_title,
  parasire_scoala: m.soc_parasire_scoala_title,
  pensii_batranete: m.soc_pensii_batranete_title,
  pil_locuitor: m.soc_pil_locuitor_title,
  autostrazi_km: m.soc_autostrazi_km_title,
  decese_rutiere: m.soc_decese_rutiere_title,
  autoturisme: m.soc_autoturisme_title,
  inflatie: m.soc_inflatie_title,
}

/** Interfața generativă: rezultatul fiecărei unelte e redat cu componentele site-ului, nu ca text liber. */
export function ToolResult({ name, result }: { name: string; result: unknown }) {
  const r = (result ?? {}) as Json
  const locale = getLocale()
  const lei = (v: unknown) => {
    const s = str(v)
    return s === null ? m.budget_missing() : m.loc_lei({ value: formatDecimal(s, 0, locale) })
  }
  const pct = (v: unknown) => {
    const s = str(v)
    return s === null ? m.budget_missing() : formatPercent(s, locale, 1)
  }
  const bn = (v: unknown) => {
    const s = str(v)
    return s === null
      ? m.budget_missing()
      : m.bn_lei({ value: formatDecimal(shiftDecimal(s, 3), 1, locale) })
  }
  const box = 'mt-3 border-l-4 border-stamp pl-4 text-sm'

  if (r.disponibil === false) return <p className={box}>{str(r.motiv)}</p>
  if (r.eroare) return <p className={box}>{str(r.eroare)}</p>

  if (name === 'cautaLocalitate' || name === 'cauta_localitate') {
    const list = (r.rezultate as { id: string; name: string; county: string }[]) ?? []
    return (
      <ul className={box}>
        {list.map((x) => (
          <li key={x.id}>
            <Link to="/localitati/$id" params={{ id: x.id }}>
              {x.name}
            </Link>{' '}
            <span className="text-ink-soft">{x.county}</span>
          </li>
        ))}
      </ul>
    )
  }
  if (name === 'cautaInstitutie' || name === 'cauta_institutie') {
    const list = (r.rezultate as { cui: string; name: string; county: string }[]) ?? []
    return (
      <ul className={box}>
        {list.map((x) => (
          <li key={x.cui}>
            <Link to="/institutii/$cui" params={{ cui: x.cui }}>
              {x.name}
            </Link>{' '}
            <span className="text-ink-soft">
              {x.county} · {x.cui}
            </span>
          </li>
        ))}
      </ul>
    )
  }
  if (name === 'fisaLocalitate' || name === 'fisa_localitate') {
    const id = str(r.pagina)?.split('/').pop()
    return (
      <dl className={`${box} grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1`}>
        <dt className="col-span-2 font-bold">
          {id ? (
            <Link to="/localitati/$id" params={{ id }}>
              {str(r.nume)}
            </Link>
          ) : (
            str(r.nume)
          )}{' '}
          · {String(r.an)}
        </dt>
        <dt>{m.rev_total()}</dt>
        <dd className="text-right">{lei(r.venituri_total_lei)}</dd>
        <dt>{m.exp_total()}</dt>
        <dd className="text-right">{lei(r.cheltuieli_total_lei)}</dd>
        <dt>{m.ind_cheltuieli_loc()}</dt>
        <dd className="text-right">{lei(r.cheltuieli_pe_locuitor_lei)}</dd>
      </dl>
    )
  }
  if (name === 'datoriePublica' || name === 'datorie_publica') {
    return (
      <dl className={`${box} grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1`}>
        <dt className="col-span-2 font-bold">
          <Link to="/datorie">{m.debt_title()}</Link> · {String(r.an)}
        </dt>
        <dt>{m.debt_col_debt()}</dt>
        <dd className="text-right">
          {pct(r.datorie_procent_pib)} ({bn(r.datorie_milioane_lei)})
        </dd>
        <dt>{m.debt_col_balance()}</dt>
        <dd className="text-right">{pct(r.deficit_procent_pib)}</dd>
        <dt>{m.debt_col_interest()}</dt>
        <dd className="text-right">{bn(r.dobanzi_milioane_lei)}</dd>
      </dl>
    )
  }
  if (name === 'bugetPeFunctii' || name === 'buget_pe_functii') {
    const items = ((r.functii as Json[]) ?? []).flatMap((f) => {
      const share = str(f.procent_din_total)
      const label = cofog[String(f.cod)]
      return share && label
        ? [{ id: String(f.cod), label: label(), value: Number(share), text: pct(share) }]
        : []
    })
    return (
      <div className="mt-3">
        <p className="text-sm font-bold">
          <Link to="/buget">{m.budget_treemap_title()}</Link> · {String(r.an)}
        </p>
        <Treemap items={items} ariaLabel={m.budget_treemap_title()} />
      </div>
    )
  }
  if (name === 'indicatorSocial' || name === 'indicator_social') {
    const rows = (k: string) => (((r.serii as Json | undefined)?.[k] as Json[]) ?? []) as Json[]
    const unit = str(r.unitate) ?? ''
    const fmt = (v: string) =>
      unit.includes('%') ? formatPercent(v, locale, 1) : `${formatDecimal(v, 0, locale)} ${unit}`
    const ro = rows('RO')
    if (ro.length === 0) return null
    const pts = (k: string) => rows(k).map((p) => ({ x: Number(p.an), value: str(p.valoare) }))
    const xs = ro.map((p) => Number(p.an))
    const ind = String(r.indicator)
    return (
      <div className="mt-3">
        <p className="text-sm font-bold">
          <a href={str(r.pagina) ?? '/societate'}>{indTitle[ind]?.() ?? ind}</a>
        </p>
        <TrendLine
          ariaLabel={indTitle[ind]?.() ?? ind}
          format={fmt}
          xTicks={xs.filter((_, i) => i % 3 === 0)}
          yStep={Math.max(...ro.map((p) => Number(p.valoare ?? 0))) > 1000 ? 10000 : 5}
          includeZero
          series={[
            { id: 'RO', label: m.budget_legend_ro(), style: 'primary', points: pts('RO') },
            { id: 'UE', label: m.debt_eu(), style: 'compare', dash: '6 4', points: pts('UE') },
          ]}
        />
      </div>
    )
  }
  return null
}
