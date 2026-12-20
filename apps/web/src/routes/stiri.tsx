import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { Button } from '../components/ui/button'
import { TextField } from '../components/ui/input'
import { SelectField } from '../components/ui/select'
import { filterNews, newsQuery, TOPIC_PAGE, TOPICS, type Topic } from '../lib/news'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/stiri')({
  loader: ({ context }) => context.queryClient.ensureQueryData(newsQuery),
  head: () => ({ meta: [{ title: `${m.news_title()} | ${m.site_name()}` }] }),
  component: NewsPage,
})

const PAGE = 40

const topicLabel: Record<Topic, () => string> = {
  buget: m.topic_buget,
  datorie: m.topic_datorie,
  taxe: m.topic_taxe,
  'fonduri-ue': m['topic_fonduri-ue'],
  achizitii: m.topic_achizitii,
  drumuri: m.topic_drumuri,
  carburanti: m.topic_carburanti,
  pensii: m.topic_pensii,
  sanatate: m.topic_sanatate,
  educatie: m.topic_educatie,
  inflatie: m.topic_inflatie,
  legi: m.topic_legi,
  localitati: m.topic_localitati,
}

const when = new Intl.DateTimeFormat('ro-RO', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Bucharest',
})

function NewsPage() {
  const { data } = useSuspenseQuery(newsQuery)
  const heading = m.news_title()
  const lede = m.news_lede()
  const [topic, setTopic] = useState('')
  const [feed, setFeed] = useState('')
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const all = data?.items ?? []
  const shown = useMemo(() => filterNews(all, { topic, feed, text }), [all, topic, feed, text])

  if (data === null) {
    return (
      <Shell heading={heading} lede={lede}>
        <p className="mt-10 max-w-prose text-ink-soft">{m.news_missing()}</p>
      </Shell>
    )
  }
  if (data.approvedFeeds === 0) {
    return (
      <Shell heading={heading} lede={lede}>
        <p className="mt-10 max-w-prose border-l-4 border-ink pl-4">{m.news_none_approved()}</p>
        <p className="mt-6 max-w-prose text-ink-soft">{m.news_none_why()}</p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link to="/politica-editoriala" className="font-bold">
            {m.editorial_title()}
          </Link>
          <Link to="/surse" className="font-bold">
            {m.nav_sources()}
          </Link>
        </p>
      </Shell>
    )
  }
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />

  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />
      <p className="mt-6 max-w-prose border-l-4 border-ink pl-4 text-sm text-ink-soft">
        {m.news_disclaimer()}
      </p>

      <search className="mt-8 grid gap-4 md:grid-cols-[1fr_1fr_2fr]">
        <SelectField
          label={m.news_topic()}
          value={topic}
          onValueChange={(v) => {
            setTopic(v)
            setLimit(PAGE)
          }}
          options={[
            { value: '', label: m.news_all() },
            ...TOPICS.map((t) => ({ value: t, label: topicLabel[t]() })),
          ]}
        />
        <SelectField
          label={m.news_outlet()}
          value={feed}
          onValueChange={(v) => {
            setFeed(v)
            setLimit(PAGE)
          }}
          options={[
            { value: '', label: m.news_all_outlets() },
            ...Object.entries(data.feeds).map(([id, f]) => ({
              value: `presa-${id}`,
              label: f.name,
            })),
          ]}
        />
        <TextField
          type="search"
          label={m.news_search()}
          value={text}
          onValueChange={(v) => {
            setText(v)
            setLimit(PAGE)
          }}
          placeholder={m.news_search_placeholder()}
        />
      </search>

      {topic ? (
        <p className="mt-6">
          {m.news_data()}{' '}
          <Link to={TOPIC_PAGE[topic as Topic]} className="font-bold">
            {topicLabel[topic as Topic]()}
          </Link>
        </p>
      ) : null}

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">
        {m.news_count({
          shown: String(Math.min(limit, shown.length)),
          total: String(shown.length),
          days: String(data.keepDays),
        })}
      </p>
      {shown.length === 0 ? (
        <p className="mt-6 text-ink-soft">{m.news_empty()}</p>
      ) : (
        <ol className="mt-4 max-w-4xl">
          {shown.slice(0, limit).map((i) => (
            <li key={i.id} className="border-b border-rule py-4">
              <a
                href={i.url}
                target="_blank"
                rel="noreferrer noopener"
                className="text-lg font-bold"
              >
                {i.displayText}
              </a>
              <p className="mt-1 text-sm text-ink-soft">
                {i.publisher}
                {i.publishedAt ? `, ${when.format(new Date(i.publishedAt))}` : ''}
                {' · '}
                {m.news_auto_label()}
              </p>
              {i.themes.length ? (
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span className="text-ink-soft">{m.news_data()}</span>
                  {i.themes.map((t) => (
                    <Link key={t} to={TOPIC_PAGE[t]}>
                      {topicLabel[t]()}
                    </Link>
                  ))}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {shown.length > limit ? (
        <Button className="mt-6" onClick={() => setLimit((l) => l + PAGE)}>
          {m.news_more()}
        </Button>
      ) : null}

      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.news_feeds_title()}</h2>
        <ul className="mt-3 space-y-1 text-sm text-ink-soft">
          {Object.values(data.feeds).map((f) => (
            <li key={f.url}>
              {f.status === 'ok'
                ? m.news_feed_ok({ name: f.name, count: String(f.items ?? 0) })
                : f.status === 'blocat'
                  ? m.news_feed_pending({ name: f.name })
                  : m.news_feed_error({ name: f.name })}
            </li>
          ))}
        </ul>
      </aside>
    </Shell>
  )
}
