import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { TextField } from '../components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { formatDecimal, formatPercent } from '../lib/decimal'
import { localitiesQuery, localityQuery } from '../lib/local-budgets'
import { economicLabel, functionLabel, kindLabel } from '../lib/locality-labels'
import { perCapita } from '../lib/money'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const id = z.coerce.string().max(40).optional().catch(undefined)

export const Route = createFileRoute('/compara')({
  validateSearch: z.object({ a: id, b: id }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    Promise.all(
      [deps.a, deps.b].map((x) =>
        x ? context.queryClient.ensureQueryData(localityQuery(x)) : null,
      ),
    ),
  head: () => ({ meta: [{ title: `${m.cmp_title()} | ${m.site_name()}` }] }),
  component: ComparePage,
})

type Locality = NonNullable<
  Awaited<ReturnType<NonNullable<ReturnType<typeof localityQuery>['queryFn']>>>
>

function useLocality(key: string | undefined) {
  const { data } = useQuery({ ...localityQuery(key ?? ''), enabled: !!key })
  return data && (data.verified || PREVIEW) ? data : null
}

function ComparePage() {
  const { a, b } = Route.useSearch()
  const left = useLocality(a)
  const right = useLocality(b)
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.cmp_title()}</h1>
      <p className="mt-2 max-w-prose text-lg text-ink-soft">{m.cmp_lede()}</p>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <Picker side="a" label={m.cmp_first()} chosen={left} />
        <Picker side="b" label={m.cmp_second()} chosen={right} />
      </div>
      {left && right ? <Comparison left={left} right={right} /> : null}
    </div>
  )
}

function Picker({
  side,
  label,
  chosen,
}: {
  side: 'a' | 'b'
  label: string
  chosen: Locality | null
}) {
  const navigate = useNavigate({ from: Route.fullPath })
  const [text, setText] = useState('')
  const q = text.trim()
  const { data } = useQuery({ ...localitiesQuery({ q }), enabled: q.length > 1 })
  return (
    <div>
      <TextField label={label} value={text} onValueChange={setText} />
      {q.length > 1 ? (
        <ul className="mt-2 list-none p-0">
          {data?.rows.slice(0, 6).map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="cursor-pointer py-1 text-left underline"
                onClick={() => {
                  setText('')
                  navigate({ search: (s) => ({ ...s, [side]: r.id }) })
                }}
              >
                {r.name} ({r.county})
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {chosen ? (
        <p className="mt-2 font-bold">
          <Link to="/localitati/$id" params={{ id: chosen.entity.id }}>
            {chosen.entity.name}
          </Link>
          <span className="block text-sm font-normal text-ink-soft">
            {kindLabel[chosen.entity.kind]()}, {chosen.entity.county}
          </span>
        </p>
      ) : null}
    </div>
  )
}

function Comparison({ left, right }: { left: Locality; right: Locality }) {
  const locale = getLocale()
  const nf = new Intl.NumberFormat('ro-RO')
  const lei = (v: string | null) =>
    v === null ? '–' : m.cmp_lei({ value: formatDecimal(v, 0, locale) })
  const per = (d: Locality, v: string | null) => lei(perCapita(v, d.population?.value ?? null))
  const rows: { label: string; of: (d: Locality) => string }[] = [
    {
      label: m.cmp_population(),
      of: (d) => (d.population ? `${nf.format(d.population.value)} (${d.population.year})` : '–'),
    },
    { label: m.cmp_revenue(), of: (d) => per(d, d.revenue) },
    { label: m.cmp_spending(), of: (d) => per(d, d.spending) },
    {
      label: m.ind_pondere_proprii(),
      of: (d) => (d.ownShare ? formatPercent(d.ownShare, locale) : '–'),
    },
    ...left.economic.map((e) => ({
      label: economicLabel[e.code]?.() ?? e.code,
      of: (d: Locality) => lei(d.economic.find((x) => x.code === e.code)?.perCapita ?? null),
    })),
    ...left.functions.map((f) => ({
      label: functionLabel[f.code]?.() ?? f.code,
      of: (d: Locality) => lei(d.functions.find((x) => x.code === f.code)?.perCapita ?? null),
    })),
  ]
  return (
    <section aria-labelledby="cmp" className="mt-12">
      <h2 id="cmp" className="text-xl font-bold">
        {m.cmp_heading({ year: left.year })}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.cmp_note()}</p>
      <Table className="mt-4">
        <TableHeader>
          <TableRow className="border-b-2 border-ink text-sm">
            <TableHead>{m.cmp_col_what()}</TableHead>
            <TableHead align="right">{left.entity.name}</TableHead>
            <TableHead align="right">{right.entity.name}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.label} className="border-b border-rule">
              <TableHead scope="row" className="font-normal">
                {r.label}
              </TableHead>
              <TableCell align="right">{r.of(left)}</TableCell>
              <TableCell align="right">{r.of(right)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
