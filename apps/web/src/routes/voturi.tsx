import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { TextField } from '../components/ui/input'
import { fold, OPTIONS, officialVoteUrl, share, voturiQuery } from '../lib/cdep-voturi'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/voturi')({
  loader: ({ context }) => context.queryClient.ensureQueryData(voturiQuery),
  head: () => ({ meta: [{ title: `${m.voturi_title()} | ${m.site_name()}` }] }),
  component: VotesPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'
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

      <section aria-labelledby="v-grupuri" className="mt-14">
        <h2 id="v-grupuri" className="text-xl font-bold">
          {m.voturi_groups_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_groups_note()}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.voturi_col_group()}
                </th>
                {OPTIONS.map((o) => (
                  <th key={o} scope="col" className="py-2 pr-4 text-right">
                    {LABEL[o]()}
                  </th>
                ))}
                <th scope="col" className="w-1/4 py-2">
                  <span className="sr-only">{m.voturi_col_total()}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.groups.map((g) => (
                <tr key={g.name} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {g.name}
                  </th>
                  {OPTIONS.map((o) => (
                    <td key={o} className="py-2 pr-4 text-right">
                      {nf.format(g[o])}
                      <span className="block text-xs text-ink-soft">{pct(g[o], g.total)}</span>
                    </td>
                  ))}
                  <td className="py-2" aria-hidden="true">
                    <div className="h-3 bg-stamp" style={{ width: `${(g.total / max) * 100}%` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[48rem] border-collapse text-left tabular-nums">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="py-2 pr-4">
                    {m.voturi_col_deputy()}
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    {m.voturi_col_group()}
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right">
                    {m.voturi_col_listed()}
                  </th>
                  {OPTIONS.map((o) => (
                    <th key={o} scope="col" className="py-2 pr-4 text-right">
                      {LABEL[o]()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-4 font-normal">
                      {d.name}
                    </th>
                    <td className="py-2 pr-4">{d.group}</td>
                    <td className="py-2 pr-4 text-right">{nf.format(d.listed)}</td>
                    {OPTIONS.map((o) => (
                      <td key={o} className="py-2 pr-4 text-right">
                        {nf.format(d[o])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="v-recente" className="mt-14">
        <h2 id="v-recente" className="text-xl font-bold">
          {m.voturi_recent_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.voturi_recent_note()}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[52rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.voturi_col_date()}
                </th>
                <th scope="col" className="py-2 pr-4">
                  {m.voturi_col_subject()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.voturi_col_present()}
                </th>
                {OPTIONS.map((o) => (
                  <th key={o} scope="col" className="py-2 pr-4 text-right">
                    {LABEL[o]()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.recent.map((v) => (
                <tr key={v.id} className="border-b border-rule align-top">
                  <td className="py-2 pr-4 whitespace-nowrap">{fmtDate(v.at)}</td>
                  <td className="py-2 pr-4">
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
                  </td>
                  <td className="py-2 pr-4 text-right">{nf.format(v.present)}</td>
                  {OPTIONS.map((o) => (
                    <td key={o} className="py-2 pr-4 text-right">
                      {nf.format(v[o])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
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
