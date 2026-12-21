import { Combobox } from '@base-ui/react/combobox'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useId, useState } from 'react'
import { searchSite } from '../lib/search'
import { NAV } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'

type Hit = {
  kind: 'loc' | 'inst' | 'firm' | 'dep' | 'bill' | 'page'
  id: string
  label: string
  sub: string
}

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Paginile site-ului al căror titlu conține textul căutat (fără diacritice, fără server). */
function findPages(q: string): Hit[] {
  const n = plain(q)
  return NAV.flatMap((s) =>
    s.pages
      .filter((p) => plain(p.label()).includes(n))
      .map((p) => ({ kind: 'page' as const, id: p.href, label: p.label(), sub: s.label() })),
  ).slice(0, 5)
}
type Group = { value: string; items: Hit[] }

/** Căutare unică în antet: localități, instituții, firme, deputați, inițiative și pagini. */
export function SiteSearch() {
  const navigate = useNavigate()
  const id = useId()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 200)
    return () => clearTimeout(t)
  }, [text])
  const enabled = q.length >= 2
  const { data, isFetching } = useQuery({
    queryKey: ['site-search', q],
    queryFn: () => searchSite({ data: { q } }),
    enabled,
    staleTime: 60_000,
  })
  const pages = enabled ? findPages(q) : []
  const groups: Group[] =
    enabled && (data || pages.length)
      ? [
          { value: m.search_pages(), items: pages },
          {
            value: m.search_localities(),
            items: (data?.localities ?? []).map((l) => ({
              kind: 'loc' as const,
              id: l.id,
              label: l.name,
              sub: l.county,
            })),
          },
          {
            value: m.search_institutions(),
            items: (data?.institutions ?? []).map((e) => ({
              kind: 'inst' as const,
              id: e.cui,
              label: e.name,
              sub: `${e.county} · ${e.cui}`,
            })),
          },
          {
            value: m.search_firms(),
            items: (data?.firms ?? []).map((f) => ({
              kind: 'firm' as const,
              id: f.cui,
              label: f.name,
              sub: `${f.cui} · ${m.search_firm_won({ count: f.won })}`,
            })),
          },
          {
            value: m.search_deputies(),
            items: (data?.deputies ?? []).map((d) => ({
              kind: 'dep' as const,
              id: d.id,
              label: d.name,
              sub: d.circumscription ? `${d.group} · ${d.circumscription}` : d.group,
            })),
          },
          {
            value: m.search_bills(),
            items: (data?.bills ?? []).map((b) => ({
              kind: 'bill' as const,
              id: b.id,
              label: b.title.length > 110 ? `${b.title.slice(0, 107)}…` : b.title,
              sub: b.registered ? `${b.id} · ${b.registered}` : b.id,
            })),
          },
        ].filter((g) => g.items.length > 0)
      : []

  return (
    <Combobox.Root<Hit>
      items={groups}
      filter={null}
      inputValue={text}
      onInputValueChange={(v) => setText(v)}
      itemToStringLabel={(h) => h.label}
      onValueChange={(h) => {
        if (!h) return
        setText('')
        if (h.kind === 'page') navigate({ to: h.id as never })
        else if (h.kind === 'loc') navigate({ to: '/localitati/$id', params: { id: h.id } })
        else if (h.kind === 'firm') navigate({ to: '/firme/$cui', params: { cui: h.id } })
        else if (h.kind === 'dep') navigate({ to: '/deputati/$id', params: { id: h.id } })
        else if (h.kind === 'bill') navigate({ to: '/legislativ', search: { q: h.id } })
        else navigate({ to: '/institutii/$cui', params: { cui: h.id } })
      }}
    >
      <div className="grid gap-1">
        <label htmlFor={id} className="text-sm font-bold">
          {m.search_label()}
        </label>
        <Combobox.Input
          id={id}
          data-site-search
          placeholder={m.search_placeholder()}
          className="min-h-11 w-full border border-ink bg-paper px-3 py-2 text-base placeholder:text-ink-soft/70"
        />
      </div>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} className="z-50">
          <Combobox.Popup className="max-h-[min(26rem,var(--available-height))] w-[var(--anchor-width)] overflow-y-auto border border-ink bg-paper py-1 outline-none">
            <Combobox.Empty className="text-sm text-ink-soft empty:hidden [&:not(:empty)]:px-3 [&:not(:empty)]:py-2">
              {groups.length === 0 ? (isFetching ? m.search_loading() : m.search_empty()) : null}
            </Combobox.Empty>
            <Combobox.List>
              {(g: Group) => (
                <Combobox.Group key={g.value} items={g.items}>
                  <Combobox.GroupLabel className="px-3 pt-2 text-sm font-bold text-ink-soft">
                    {g.value}
                  </Combobox.GroupLabel>
                  <Combobox.Collection>
                    {(h: Hit) => (
                      <Combobox.Item
                        key={`${h.kind}:${h.id}`}
                        value={h}
                        className="grid cursor-default gap-0 px-3 py-2 data-[highlighted]:bg-ink data-[highlighted]:text-paper"
                      >
                        <span className="text-base">{h.label}</span>
                        <span className="text-sm opacity-75">{h.sub}</span>
                      </Combobox.Item>
                    )}
                  </Combobox.Collection>
                </Combobox.Group>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
