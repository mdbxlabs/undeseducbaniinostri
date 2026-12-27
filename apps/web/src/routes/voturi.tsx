import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { BarList } from '../components/bar-list'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { TextField } from '../components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { fold, OPTIONS, officialVoteUrl, share, voturiQuery } from '../lib/cdep-voturi'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/voturi')({
  loader: ({ context }) => context.queryClient.ensureQueryData(voturiQuery),
  head: () => ({ meta: [{ title: `${m.voturi_title()} | ${m.site_name()}` }] }),
  component: VotesPage,
})

const nf = new Intl.NumberFormat('ro-RO')
const pf = new Intl.NumberFormat('ro-RO', { style: 'percent', minimumFractionDigits: 1 })
const pct = (part: number, whole: number) => {
  const s = share(part, whole)
  return s === null ? m.budget_missing() : pf.format(s / 100)
}
const fmtDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

const fmtMonth = (iso: string) =>
  new Date(`${iso}-15T12:00:00Z`).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })

const LABEL = {
  da: () => m.voturi_col_for(),
  nu: () => m.voturi_col_against(),
  ab: () => m.voturi_col_abstain(),
  nevot: () => m.voturi_col_novote(),
} as const

function VotesPage() {
  const { data } = useSuspenseQuery(voturiQuery)
  const heading = m.voturi_title()
  const lede = m.voturi_lede()
  const [text, setText] = useState('')
  const needle = fold(text.trim())
  const rows = useMemo(
    () =>
      needle
        ? data.deputies.filter((d) => fold(`${d.name} ${d.group}`).includes(needle))
        : data.deputies,
    [data.deputies, needle],
  )
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />

  const max = Math.max(...data.groups.map((g) => g.total))

  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />

      <p className="mt-10 max-w-prose font-display text-2xl font-bold leading-snug [font-stretch:85%]">
        {m.voturi_summary({
          count: nf.format(data.count),
          from: fmtDate(data.first),
          to: fmtDate(data.last),
          joint: nf.format(data.joint),
        })}
      </p>

      <section aria-labelledby="v-unitate" className="mt-14">
        <h2 id="v-unitate" className="text-xl font-bold">
          {m.voturi_unity_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_unity_note()}</p>
        <BarList
          max={1}
          rows={data.cohesion.map((g) => ({
            id: g.name,
            label: g.name,
            value: pct(g.majority, g.cast),
            size: g.majority / g.cast,
            note: m.voturi_unity_votes({ count: nf.format(g.votes) }),
          }))}
        />
      </section>

      <section aria-labelledby="v-luni" className="mt-14">
        <h2 id="v-luni" className="text-xl font-bold">
          {m.voturi_months_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_months_note()}</p>
        <BarList
          rows={data.months
            .slice(-12)
            .reverse()
            .map((x) => ({
              id: x.month,
              label: fmtMonth(x.month),
              value: nf.format(x.count),
              size: x.count,
            }))}
        />
      </section>

      <section aria-labelledby="v-grupuri" className="mt-14">
        <h2 id="v-grupuri" className="text-xl font-bold">
          {m.voturi_groups_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_groups_note()}</p>
        <div className="mt-4 relative overflow-x-auto">
          <Table className="min-w-[44rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.voturi_col_group()}</TableHead>
                {OPTIONS.map((o) => (
                  <TableHead key={o} align="right">
                    {LABEL[o]()}
                  </TableHead>
                ))}
                <TableHead className="w-1/4">
                  <span className="sr-only">{m.voturi_col_total()}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.groups.map((g) => (
                <TableRow key={g.name} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {g.name}
                  </TableHead>
                  {OPTIONS.map((o) => (
                    <TableCell key={o} align="right">
                      {nf.format(g[o])}
                      <span className="block text-xs text-ink-soft">{pct(g[o], g.total)}</span>
                    </TableCell>
                  ))}
                  <TableCell aria-hidden="true">
                    <div className="h-3 bg-stamp" style={{ width: `${(g.total / max) * 100}%` }} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section aria-labelledby="v-deputati" className="mt-14">
        <h2 id="v-deputati" className="text-xl font-bold">
          {m.voturi_deputies_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_deputies_note()}</p>
        <TextField
          className="mt-4 max-w-sm"
          type="search"
          label={m.voturi_search_label()}
          value={text}
          onValueChange={setText}
          placeholder={m.voturi_search_placeholder()}
        />
        <p className="mt-2 text-sm text-ink-soft" role="status">
          {m.voturi_shown({
            shown: nf.format(rows.length),
            total: nf.format(data.deputies.length),
          })}
        </p>
        {rows.length === 0 ? (
          <p className="mt-6 text-ink-soft">{m.voturi_empty()}</p>
        ) : (
          <div className="mt-4 relative overflow-x-auto">
            <Table className="min-w-[48rem]">
              <TableHeader>
                <TableRow className="border-b-2 border-ink">
                  <TableHead>{m.voturi_col_deputy()}</TableHead>
                  <TableHead>{m.voturi_col_group()}</TableHead>
                  <TableHead align="right">{m.voturi_col_listed()}</TableHead>
                  {OPTIONS.map((o) => (
                    <TableHead key={o} align="right">
                      {LABEL[o]()}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id} className="border-b border-rule">
                    <TableHead scope="row" className="font-normal">
                      <Link to="/deputati/$id" params={{ id: d.id }}>
                        {d.name}
                      </Link>
                    </TableHead>
                    <TableCell>{d.group}</TableCell>
                    <TableCell align="right">{nf.format(d.listed)}</TableCell>
                    {OPTIONS.map((o) => (
                      <TableCell key={o} align="right">
                        {nf.format(d[o])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section aria-labelledby="v-recente" className="mt-14">
        <h2 id="v-recente" className="text-xl font-bold">
          {m.voturi_recent_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_recent_note()}</p>
        <div className="mt-4 relative overflow-x-auto">
          <Table className="min-w-[52rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.voturi_col_date()}</TableHead>
                <TableHead>{m.voturi_col_subject()}</TableHead>
                <TableHead align="right">{m.voturi_col_present()}</TableHead>
                {OPTIONS.map((o) => (
                  <TableHead key={o} align="right">
                    {LABEL[o]()}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recent.map((v) => (
                <TableRow key={v.id} className="border-b border-rule align-top">
                  <TableCell className="whitespace-nowrap">{fmtDate(v.at)}</TableCell>
                  <TableCell>
                    {v.subject}
                    {v.joint ? (
                      <span className="block text-sm text-ink-soft">{m.voturi_joint()}</span>
                    ) : null}{' '}
                    <a
                      href={officialVoteUrl(v.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-ink-soft"
                    >
                      {m.voturi_official()}
                    </a>
                  </TableCell>
                  <TableCell align="right">{nf.format(v.present)}</TableCell>
                  {OPTIONS.map((o) => (
                    <TableCell key={o} align="right">
                      {nf.format(v[o])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.voturi_limits_title()}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
          <li>{m.voturi_limit_1()}</li>
          <li>{m.voturi_limit_2()}</li>
          <li>{m.voturi_limit_3()}</li>
          <li>{m.voturi_limit_4({ since: fmtDate(data.since) })}</li>
        </ul>
      </aside>
    </Shell>
  )
}
