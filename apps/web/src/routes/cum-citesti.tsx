import { createFileRoute, Link } from '@tanstack/react-router'
import { Term } from '../components/term'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/cum-citesti')({
  head: () => ({ meta: [{ title: `${m.read_title()} | ${m.site_name()}` }] }),
  component: ReadPage,
})

function ReadPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.read_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.read_lede()}</p>
      <div className="mt-12 max-w-prose space-y-10">
        <section aria-labelledby="unitati">
          <h2 id="unitati" className="text-xl font-bold">
            {m.read_h_units()}
          </h2>
          <p className="mt-2">{m.read_p_units()}</p>
        </section>
        <section aria-labelledby="angajat">
          <h2 id="angajat" className="text-xl font-bold">
            <Term id="angajament" /> / <Term id="plata" />
          </h2>
          <p className="mt-2">{m.read_p_commit()}</p>
        </section>
        <section aria-labelledby="perioada">
          <h2 id="perioada" className="text-xl font-bold">
            {m.read_h_period()}
          </h2>
          <p className="mt-2">{m.read_p_period()}</p>
        </section>
        <section aria-labelledby="locuitor">
          <h2 id="locuitor" className="text-xl font-bold">
            <Term id="locuitor" />
          </h2>
          <p className="mt-2">{m.read_p_capita()}</p>
        </section>
        <section aria-labelledby="lipsa">
          <h2 id="lipsa" className="text-xl font-bold">
            <Term id="fara-date" />
          </h2>
          <p className="mt-2">{m.read_p_missing()}</p>
        </section>
        <section aria-labelledby="comparatie">
          <h2 id="comparatie" className="text-xl font-bold">
            {m.read_h_compare()}
          </h2>
          <p className="mt-2">{m.read_p_compare()}</p>
        </section>
        <p>
          <Link to="/glosar">{m.read_to_glossary()}</Link>
        </p>
      </div>
    </div>
  )
}
