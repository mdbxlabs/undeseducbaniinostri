import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useMemo } from 'react'
import {
  countryName,
  MAX_COMPARE,
  type Member,
  parseCountries,
  serializeCountries,
} from '../lib/countries'
import { m } from '../paraglide/messages.js'
import { Button } from './ui/button'
import { Checkbox } from './ui/checkbox'
import { Collapsible } from './ui/collapsible'

/** Țările alese stau în adresă (`?tari=IT,PL`), ca o comparație să se poată trimite cuiva. */
export function useCompareCountries() {
  const raw = useRouterState({
    select: (s) => (s.location.search as Record<string, unknown>).tari,
  })
  const selected = useMemo(() => parseCountries(raw), [raw])
  const navigate = useNavigate()
  const setSelected = (list: Member[]) =>
    navigate({
      to: '.',
      search: ((prev: Record<string, unknown>) => ({
        ...prev,
        tari: serializeCountries(list),
      })) as never,
      replace: true,
      resetScroll: false,
    })
  return [selected, setSelected] as const
}

/** Doar țările alese care au date în setul afișat. */
export function shownCountries(selected: readonly Member[], available: readonly Member[]) {
  return selected.filter((g) => available.includes(g))
}

export function CountryPicker({ available }: { available: readonly Member[] }) {
  const [selected, setSelected] = useCompareCountries()
  if (available.length === 0) return null
  const full = selected.length >= MAX_COMPARE
  const missing = selected.filter((g) => !available.includes(g))
  const toggle = (g: Member) =>
    setSelected(selected.includes(g) ? selected.filter((x) => x !== g) : [...selected, g])
  return (
    <Collapsible
      title={m.compare_title()}
      defaultOpen={selected.length > 0}
      className="mt-8 max-w-3xl border-t-2 border-ink pt-2"
    >
      <p className="mt-2 text-sm text-ink-soft">
        {selected.length
          ? m.compare_selected({ list: selected.map(countryName).join(', ') })
          : m.compare_none()}
      </p>
      <fieldset className="mt-4">
        <legend className="text-sm text-ink-soft">
          {m.compare_help({ max: String(MAX_COMPARE) })}
        </legend>
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 md:grid-cols-4">
          {available.map((g) => {
            const checked = selected.includes(g)
            return (
              <Checkbox
                key={g}
                checked={checked}
                disabled={!checked && full}
                onCheckedChange={() => toggle(g)}
              >
                {countryName(g)}
              </Checkbox>
            )
          })}
        </div>
      </fieldset>
      {full ? (
        <p className="mt-3 text-sm text-ink-soft">
          {m.compare_limit({ max: String(MAX_COMPARE) })}
        </p>
      ) : null}
      {missing.length ? (
        <p className="mt-3 text-sm text-ink-soft">
          {m.compare_missing({ list: missing.map(countryName).join(', ') })}
        </p>
      ) : null}
      {selected.length ? (
        <Button variant="legatura" className="mt-4 text-sm" onClick={() => setSelected([])}>
          {m.compare_reset()}
        </Button>
      ) : null}
    </Collapsible>
  )
}
