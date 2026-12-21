import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Collapsible } from '../components/ui/collapsible'
import { checksQuery } from '../lib/checks'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/de-verificat')({
  loader: ({ context }) => context.queryClient.ensureQueryData(checksQuery),
  head: () => ({ meta: [{ title: `${m.chk_title()} | ${m.site_name()}` }] }),
  component: ChecksPage,
})

const groupLabel = {
  empty: m.chk_group_empty,
  header: m.chk_group_header,
  other: m.chk_group_other,
}
const groupHelp = {
  empty: m.chk_help_empty,
  header: m.chk_help_header,
  other: m.chk_help_other,
}

function ChecksPage() {
  const { data } = useSuspenseQuery(checksQuery)
  return (
    <div className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.chk_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.chk_lede()}</p>

      <section aria-labelledby="chk-surse" className="mt-12">
        <h2 id="chk-surse" className="text-xl font-bold">
          {m.chk_sources_title()}
        </h2>
        <p className="mt-2 max-w-prose">
          {m.chk_sources_count({ verified: String(data.verified), total: String(data.total) })}
        </p>
        <p className="mt-2 max-w-prose text-ink-soft">{m.chk_sources_body()}</p>
        {data.pending.length ? (
          <Collapsible title={m.chk_sources_list()} className="mt-3">
            <ul className="mt-3 list-disc pl-6 text-sm">
              {data.pending.map((s) => (
                <li key={s.id}>{s.name}</li>
              ))}
            </ul>
          </Collapsible>
        ) : null}
        <p className="mt-3">
          <Link to="/surse">{m.sources_title()}</Link>
        </p>
      </section>

      <section aria-labelledby="chk-semnale" className="mt-14">
        <h2 id="chk-semnale" className="text-xl font-bold">
          {m.chk_signals_title()}
        </h2>
        <p className="mt-2 max-w-prose text-ink-soft">{m.chk_signals_note()}</p>
        <ul className="mt-6 grid list-none gap-8 p-0">
          {data.groups.map((g) => (
            <li key={g.id} className="border-t-2 border-ink pt-3">
              <h3 className="text-lg font-bold">
                {groupLabel[g.id]()}: {g.count}
              </h3>
              <p className="mt-1 max-w-prose text-sm text-ink-soft">{groupHelp[g.id]()}</p>
              <Collapsible
                title={m.chk_examples({ n: String(g.examples.length) })}
                className="mt-2"
              >
                <ul className="mt-2 list-disc pl-6 text-sm">
                  {g.examples.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </Collapsible>
            </li>
          ))}
          {data.cofogSignals.length ? (
            <li className="border-t-2 border-ink pt-3">
              <h3 className="text-lg font-bold">
                {m.chk_group_cofog()} · {data.cofogSignals.length}
              </h3>
              <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.chk_help_cofog()}</p>
              <ul className="mt-2 list-disc pl-6 text-sm">
                {data.cofogSignals.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </li>
          ) : null}
        </ul>
      </section>

      <p className="mt-12 max-w-prose text-ink-soft">
        {m.chk_more()} <Link to="/metodologie">{m.nav_method()}</Link>.
      </p>
    </div>
  )
}
