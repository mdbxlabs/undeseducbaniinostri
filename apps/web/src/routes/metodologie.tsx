import { createFileRoute } from '@tanstack/react-router'
import { REPO_URL } from '../components/site-footer'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/metodologie')({
  head: () => ({ meta: [{ title: `${m.method_title()} | ${m.site_name()}` }] }),
  component: MethodPage,
})

function MethodPage() {
  const sections = [
    { id: 'sursa', h: m.method_h_source(), p: m.method_p_source() },
    { id: 'comparatii', h: m.method_h_compare(), p: m.method_p_compare() },
    { id: 'locuitor', h: m.method_h_per_capita(), p: m.method_p_per_capita() },
    { id: 'achizitii', h: m.method_h_procurement(), p: m.method_p_procurement() },
    { id: 'legi', h: m.method_h_legislative(), p: m.method_p_legislative() },
    { id: 'semnale', h: m.method_h_signals(), p: m.method_p_signals() },
    { id: 'reguli', h: m.method_h_neutral(), p: m.method_p_neutral() },
    { id: 'analiza', h: m.method_h_analysis(), p: m.method_p_analysis() },
    { id: 'persoane', h: m.method_h_people(), p: m.method_p_people() },
    { id: 'alegeri', h: m.method_h_elections(), p: m.method_p_elections() },
    { id: 'independenta', h: m.method_h_independence(), p: m.method_p_independence() },
    { id: 'automat', h: m.method_h_generated(), p: m.method_p_generated() },
    { id: 'greseli', h: m.method_h_errors(), p: m.method_p_errors() },
  ]
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.method_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.method_lede()}</p>
      <div className="mt-12 max-w-prose space-y-10">
        {sections.map((s) => (
          <section key={s.id} aria-labelledby={s.id}>
            <h2 id={s.id} className="text-xl font-bold">
              {s.h}
            </h2>
            <p className="mt-2">
              {s.p}
              {s.id === 'greseli' ? (
                <>
                  {' '}
                  <a href={`${REPO_URL}/issues`}>GitHub</a>
                </>
              ) : null}
            </p>
          </section>
        ))}
      </div>
    </div>
  )
}
