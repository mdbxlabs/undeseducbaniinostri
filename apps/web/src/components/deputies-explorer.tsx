import { eq, like, useLiveQuery } from '@tanstack/react-db'
import { useMemo, useState } from 'react'
import { createDeputiesCollection, type DeputyRow, normalize } from '../lib/db/deputies'
import { m } from '../paraglide/messages.js'

/** Căutare live (nume sau județ, fără diacritice) și filtru pe grup, peste toți deputații. */
export function DeputiesExplorer({
  rows,
  groups,
}: {
  rows: DeputyRow[]
  groups: { id: string; name: string }[]
}) {
  const collection = useMemo(() => createDeputiesCollection(rows), [rows])
  const [text, setText] = useState('')
  const [groupId, setGroupId] = useState('')
  const needle = normalize(text)

  const { data } = useLiveQuery({
    query: (q) => {
      let query = q.from({ d: collection })
      if (needle) query = query.where(({ d }) => like(d.search, `%${needle}%`))
      if (groupId) query = query.where(({ d }) => eq(d.groupId, groupId))
      return query.orderBy(({ d }) => d.search, 'asc')
    },
  })
  const groupName = Object.fromEntries(groups.map((g) => [g.id, g.name]))
  const nf = new Intl.NumberFormat('ro-RO')
  const shown = data ?? []

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1 text-sm">
          <span className="font-bold">{m.cdep_search_label()}</span>
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={m.cdep_search_placeholder()}
            className="min-w-64 border-2 border-ink bg-paper px-3 py-2 text-base"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-bold">{m.cdep_filter_group()}</span>
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="border-2 border-ink bg-paper px-3 py-2 text-base"
          >
            <option value="">{m.cdep_filter_all()}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-3 text-sm text-ink-soft" aria-live="polite">
        {m.cdep_search_count({ count: nf.format(shown.length), total: nf.format(rows.length) })}
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className="py-2 pr-4">
                {m.cdep_col_name()}
              </th>
              <th scope="col" className="py-2 pr-4">
                {m.cdep_col_group()}
              </th>
              <th scope="col" className="py-2">
                {m.cdep_col_circ()}
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, 60).map((d) => (
              <tr key={d.id} className="border-b border-rule">
                <th scope="row" className="py-1 pr-4 font-normal">
                  {d.name}
                </th>
                <td className="py-1 pr-4">{groupName[d.groupId] ?? d.groupId}</td>
                <td className="py-1">{d.circumscription ?? m.cdep_minorities()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > 60 ? (
        <p className="mt-2 text-sm text-ink-soft">
          {m.cdep_search_more({ count: nf.format(shown.length - 60) })}
        </p>
      ) : null}
    </div>
  )
}
