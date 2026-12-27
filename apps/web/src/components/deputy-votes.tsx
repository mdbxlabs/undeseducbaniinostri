import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { longDate } from '../lib/dates'
import { deputyVotesQuery } from '../lib/deputies'
import { m } from '../paraglide/messages.js'

const OPTION_LABEL = {
  da: m.dep_opt_da,
  nu: m.dep_opt_nu,
  ab: m.dep_opt_ab,
  nevot: m.dep_opt_nevot,
}

/** Cum a votat deputatul la fiecare vot, cu căutare în subiectul votului. */
export function DeputyVotes({ id }: { id: string }) {
  const [q, setQ] = useState('')
  const { data } = useQuery(deputyVotesQuery(id, q))
  if (!data || (data.total === 0 && !q)) return null
  return (
    <section aria-labelledby="voturile" className="mt-12 max-w-3xl">
      <h2 id="voturile" className="text-xl font-bold">
        {m.dep_each_title()}
      </h2>
      <label className="mt-4 block max-w-xl">
        <span className="block text-sm font-bold">{m.dep_each_search()}</span>
        <input
          type="search"
          value={q}
          maxLength={80}
          onChange={(e) => setQ(e.target.value)}
          className="mt-1 w-full border border-ink bg-transparent px-3 py-2"
        />
      </label>
      <p className="mt-3 text-sm text-ink-soft">
        {m.dep_each_count({ total: String(data.total), shown: String(data.rows.length) })}
      </p>
      <ul className="mt-2 list-none p-0">
        {data.rows.map((v) => (
          <li key={v.id} className="border-b border-rule py-3">
            <p className="font-bold">{OPTION_LABEL[v.option]()}</p>
            <p className="break-words">{v.subject}</p>
            <p className="text-sm text-ink-soft">
              {longDate(v.at)} ·{' '}
              <a href={v.url} rel="noreferrer">
                {m.dep_each_official()}
              </a>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
