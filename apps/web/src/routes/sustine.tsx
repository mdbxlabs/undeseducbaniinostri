import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from '../components/ui/button'
import { EmailField } from '../components/ui/input'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/sustine')({
  head: () => ({ meta: [{ title: `${m.support_title()} | ${m.site_name()}` }] }),
  component: SupportPage,
})

// Legăturile se configurează la build, după ce sunt create conturile (vezi docs/ARHITECTURA.md, „Rulare și publicare”).
const DONATE_URL = import.meta.env.VITE_DONATE_URL as string | undefined
const NEWSLETTER_ACTION = import.meta.env.VITE_NEWSLETTER_ACTION as string | undefined

function SupportPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.support_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.support_lede()}</p>

      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <section aria-labelledby="newsletter">
          <h2 id="newsletter" className="text-xl font-bold">
            {m.support_newsletter_title()}
          </h2>
          <p className="mt-2 max-w-prose">{m.support_newsletter_body()}</p>
          {NEWSLETTER_ACTION ? (
            <form action={NEWSLETTER_ACTION} method="post" className="mt-4 flex flex-wrap gap-3">
              <EmailField label={m.support_email()} />
              <Button type="submit" variant="plin" className="self-end font-bold">
                {m.support_subscribe()}
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-ink-soft">{m.support_soon()}</p>
          )}
          <p className="mt-3 text-sm text-ink-soft">{m.support_privacy()}</p>
        </section>

        <section aria-labelledby="donatii">
          <h2 id="donatii" className="text-xl font-bold">
            {m.support_donate_title()}
          </h2>
          <p className="mt-2 max-w-prose">{m.support_donate_body()}</p>
          {DONATE_URL ? (
            <p className="mt-4">
              <a
                href={DONATE_URL}
                rel="noopener"
                className="inline-block bg-ink px-5 py-3 font-bold text-paper no-underline hover:bg-stamp"
              >
                {m.support_donate_button()}
              </a>
            </p>
          ) : (
            <p className="mt-4 text-ink-soft">{m.support_soon()}</p>
          )}
          <p className="mt-3 text-sm text-ink-soft">{m.support_independence()}</p>
        </section>
      </div>

      <section aria-labelledby="sustinatori" className="mt-14 max-w-prose">
        <h2 id="sustinatori" className="text-xl font-bold">
          {m.support_who_title()}
        </h2>
        <p className="mt-2 text-ink-soft">{m.support_who_body()}</p>
        <p className="mt-4">
          <Link to="/credite">{m.support_credits_link()}</Link>
        </p>
      </section>
    </div>
  )
}
