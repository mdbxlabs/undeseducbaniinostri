import { createFileRoute } from '@tanstack/react-router'
import { AssistantChat } from '../components/assistant-chat'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/asistent')({
  head: () => ({ meta: [{ title: `${m.asst_title()} | ${m.site_name()}` }] }),
  component: AssistantPage,
})

function AssistantPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.asst_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.asst_lede()}</p>
      <AssistantChat />
    </div>
  )
}
