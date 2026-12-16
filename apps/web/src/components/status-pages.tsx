import { Link } from '@tanstack/react-router'
import { m } from '../paraglide/messages.js'

function StatusPage({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{body}</p>
      <p className="mt-8">
        <Link to="/">{m.back_home()}</Link>
      </p>
    </div>
  )
}

export function NotFoundPage() {
  return <StatusPage title={m.not_found_title()} body={m.not_found_body()} />
}

export function ErrorPage() {
  return <StatusPage title={m.error_title()} body={m.error_body()} />
}
