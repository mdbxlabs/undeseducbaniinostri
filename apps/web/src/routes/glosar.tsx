import { createFileRoute } from '@tanstack/react-router'
import { GLOSSARY } from '../lib/glossary'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/glosar')({
  head: () => ({ meta: [{ title: `${m.gl_title()} | ${m.site_name()}` }] }),
  component: GlossaryPage,
})

function GlossaryPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.gl_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.gl_lede()}</p>
      <dl className="mt-12 max-w-prose space-y-8">
        {GLOSSARY.map((g) => (
          <div key={g.id} id={g.id} className="scroll-mt-24">
            <dt className="text-xl font-bold">{g.term()}</dt>
            <dd className="mt-1">{g.def()}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
