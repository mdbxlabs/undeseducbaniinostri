import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { DeputyVotes } from '../../components/deputy-votes'
import { ShareButton } from '../../components/share-button'
import { share } from '../../lib/cdep-voturi'
import { longDate } from '../../lib/dates'
import { type DeputyView, deputyQuery, deputyVotesQuery } from '../../lib/deputies'
import { PREVIEW } from '../../lib/preview'
import { m } from '../../paraglide/messages.js'

export const Route = createFileRoute('/deputati/$id')({
  loader: async ({ context, params }) => {
    const [deputy] = await Promise.all([
      context.queryClient.ensureQueryData(deputyQuery(params.id)),
      context.queryClient.ensureQueryData(deputyVotesQuery(params.id, '')),
    ])
    return deputy
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? m.dep_title_generic()} | ${m.site_name()}` },
      ...(loaderData
        ? [
            {
              name: 'description',
              content: m.dep_meta({ name: loaderData.name, group: loaderData.group }),
            },
          ]
        : []),
    ],
  }),
  component: DeputyPage,
})

const nf = new Intl.NumberFormat('ro-RO')
const pct = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 })
const day = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('ro-RO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

const OPTION_LABEL = {
  da: () => m.dep_opt_da(),
  nu: () => m.dep_opt_nu(),
  ab: () => m.dep_opt_ab(),
  nevot: () => m.dep_opt_nevot(),
} as const

function DeputyPage() {
  const { id } = Route.useParams()
  const { data } = useSuspenseQuery(deputyQuery(id))

  if (!data) {
    return (
      <Frame title={m.dep_title_generic()}>
        <p className="mt-6 max-w-prose">{m.dep_not_found({ id })}</p>
      </Frame>
    )
  }
  if (!data.verified && !PREVIEW) {
    return (
      <Frame title={data.name}>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.budget_unverified_body()}</p>
        </section>
      </Frame>
    )
  }
  return (
    <Frame title={data.name}>
      <Mandate d={data} />
      <Votes d={data} />
      <DeputyVotes id={id} />
      <Limits d={data} />
    </Frame>
  )
}

function Mandate({ d }: { d: DeputyView }) {
  const place = d.circumscription
    ? m.dep_circumscription({
        number: String(d.circumscription.number),
        name: d.circumscription.name,
      })
    : m.cdep_minorities()
  return (
    <>
      <p className="mt-2 text-lg text-ink-soft">
        {d.inOffice
          ? m.dep_lede_in_office({ group: d.group, place })
          : m.dep_lede_ended({ group: d.group, place })}
      </p>
      {!d.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}
      <dl className="mt-8 grid max-w-3xl gap-x-8 gap-y-3 sm:grid-cols-[max-content_1fr]">
        <dt className="font-bold">{m.dep_legislature()}</dt>
        <dd>{d.legislature}</dd>
        <dt className="font-bold">{m.dep_mandate()}</dt>
        <dd>
          {d.inOffice
            ? d.since
              ? m.dep_since({ date: day(d.since) })
              : m.dep_from_start()
            : d.until
              ? m.dep_until({ date: day(d.until) })
              : m.dep_ended()}
        </dd>
        {d.groupInVotes && d.groupInVotes !== d.group ? (
          <>
            <dt className="font-bold">{m.dep_group_in_votes()}</dt>
            <dd>{d.groupInVotes}</dd>
          </>
        ) : null}
        <dt className="font-bold">{m.dep_official()}</dt>
        <dd>
          <a href={d.officialUrl} rel="noopener">
            {m.dep_official_link()}
          </a>
        </dd>
      </dl>
      <div className="mt-6">
        <ShareButton />
      </div>
    </>
  )
}

function Votes({ d }: { d: DeputyView }) {
  const onList = share(d.listed, d.held)
  const expressed = d.options.reduce((s, o) => s + o.count, 0)
  return (
    <section aria-labelledby="voturi" className="mt-12 max-w-3xl">
      <h2 id="voturi" className="text-xl font-bold">
        {m.dep_votes_heading()}
      </h2>
      <p className="mt-3 text-lg">
        {m.dep_votes_listed({
          listed: nf.format(d.listed),
          held: nf.format(d.held),
          share: onList === null ? '–' : pct.format(onList),
        })}
      </p>
      {expressed > 0 ? (
        <ul className="mt-6 grid gap-3" aria-label={m.dep_options_label()}>
          {d.options.map((o) => {
            const s = share(o.count, expressed) ?? 0
            return (
              <li key={o.option} className="grid gap-1">
                <span className="flex justify-between gap-4">
                  <span>{OPTION_LABEL[o.option]()}</span>
                  <span className="tabular-nums">
                    {nf.format(o.count)} <span className="text-ink-soft">({pct.format(s)}%)</span>
                  </span>
                </span>
                <span className="block h-3 bg-rule" aria-hidden="true">
                  <span className="block h-3 bg-stamp" style={{ width: `${s}%` }} />
                </span>
              </li>
            )
          })}
        </ul>
      ) : null}
      <p className="mt-6">
        <Link to="/voturi">{m.dep_all_votes()}</Link>
      </p>
    </section>
  )
}

function Limits({ d }: { d: DeputyView }) {
  return (
    <aside aria-labelledby="limite" className="mt-12 max-w-prose border-l-4 border-rule pl-5">
      <h2 id="limite" className="text-lg font-bold">
        {m.dep_limits_heading()}
      </h2>
      <ul className="mt-2 list-disc pl-5 text-ink-soft">
        <li>{m.dep_limit_absence()}</li>
        <li>
          {m.dep_limit_period({
            from: d.firstVote ? day(d.firstVote) : '–',
            to: d.lastVote ? day(d.lastVote) : '–',
          })}
        </li>
        <li>{m.dep_limit_joint()}</li>
      </ul>
      <p className="mt-3 text-sm text-ink-soft">
        {m.dep_sources({
          composition: longDate(d.fetchedAt.composition),
          votes: longDate(d.fetchedAt.votes),
        })}
      </p>
    </aside>
  )
}

function Frame({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <p className="text-sm">
        <Link to="/camera">{m.nav_cdep()}</Link>
      </p>
      <h1 className="mt-2 text-3xl font-extrabold [font-stretch:80%]">{title}</h1>
      {children}
    </div>
  )
}
