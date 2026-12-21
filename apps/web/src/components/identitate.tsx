import { IDENTITATE, identitateCompleta } from '../lib/identitate'
import { m } from '../paraglide/messages.js'

/** Datele reale ale titularului sau, dacă lipsesc, o mențiune vizibilă că documentul nu este final. */
export function Identitate() {
  const rows: [string, string | null][] = [
    [m.identity_l_owner(), IDENTITATE.titular],
    [m.identity_l_form(), IDENTITATE.forma],
    ...(IDENTITATE.adresa ? [[m.identity_l_address(), IDENTITATE.adresa] as [string, string]] : []),
    [m.identity_l_editor(), IDENTITATE.responsabilEditorial],
    [m.identity_l_contact(), IDENTITATE.contact],
  ]
  return (
    <div className="max-w-prose">
      {identitateCompleta ? null : (
        <p role="note" className="mb-4 border-l-4 border-ink pl-4 font-bold">
          {m.identity_missing()}
        </p>
      )}
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
        {rows.map(([k, val]) => (
          <div key={k} className="contents">
            <dt className="text-ink-soft">{k}</dt>
            <dd>{val ?? m.identity_pending()}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
