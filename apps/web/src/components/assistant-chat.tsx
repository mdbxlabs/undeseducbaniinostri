import { Field } from '@base-ui/react/field'
import { useQuery } from '@tanstack/react-query'
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { assistantStatusQuery } from '../lib/assistant/status'
import { m } from '../paraglide/messages.js'
import { Markdown } from './assistant-markdown'
import { ToolResult } from './assistant-results'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

type Msg = {
  role: 'user' | 'assistant'
  content: string
  tools: { name: string; result: unknown }[]
}

const activity: Record<string, () => string> = {
  cautaLocalitate: m.asst_act_locality_search,
  fisaLocalitate: m.asst_act_locality,
  cautaInstitutie: m.asst_act_institution,
  datoriePublica: m.asst_act_debt,
  bugetPeFunctii: m.asst_act_budget,
  indicatorSocial: m.asst_act_indicator,
}

const starters = () => [m.asst_q1(), m.asst_q2(), m.asst_q3(), m.asst_q4()]

/** Conversația cu Ban: aceeași componentă în panoul lateral și pe pagina întreagă. */
/**
 * Consimțământul pentru trimiterea întrebărilor către furnizorul modelului, dat explicit înainte de
 * prima trimitere. Se ține doar în memoria paginii (nu în cookie sau stocare locală): se cere din
 * nou la reîncărcarea paginii.
 */
let consimtamantAcordat = false

export function AssistantChat({ pagina, compact }: { pagina?: string; compact?: boolean }) {
  const { data } = useQuery(assistantStatusQuery)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [doing, setDoing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)

  // Derulează la ultimul mesaj când apare conținut nou.
  // biome-ignore lint/correctness/useExhaustiveDependencies: depinde de lungimea conținutului, nu de obiect
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTo({ top: el.scrollHeight })
  }, [msgs, doing])

  async function ask(q: string) {
    const question = q.trim()
    if (!question || busy) return
    if (!consimtamantAcordat) {
      setPending(question)
      return
    }
    setText('')
    setError(null)
    setBusy(true)
    setDoing(null)
    const history = [...msgs, { role: 'user' as const, content: question, tools: [] }]
    setMsgs([...history, { role: 'assistant', content: '', tools: [] }])
    const patch = (fn: (a: Msg) => Msg) =>
      setMsgs((cur) => cur.map((x, i) => (i === cur.length - 1 ? fn(x) : x)))
    const ctrl = new AbortController()
    abort.current = ctrl
    try {
      const res = await fetch('/api/asistent', {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          pagina,
          messages: history.slice(-10).map(({ role, content }) => ({ role, content })),
        }),
      })
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => null)) as { eroare?: string } | null
        throw new Error(j?.eroare ?? m.asst_error())
      }
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const l of lines) {
          if (!l) continue
          const ev = JSON.parse(l) as { t: string; v?: string; name?: string; result?: unknown }
          if (ev.t === 'text') {
            setDoing(null)
            patch((a) => ({ ...a, content: a.content + (ev.v ?? '') }))
          } else if (ev.t === 'call') setDoing(ev.name ?? null)
          else if (ev.t === 'tool') {
            setDoing(null)
            patch((a) => ({
              ...a,
              tools: [...a.tools, { name: ev.name ?? '', result: ev.result }],
            }))
          } else if (ev.t === 'error') throw new Error(m.asst_error())
        }
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setError(err instanceof Error ? err.message : m.asst_error())
      }
    } finally {
      setBusy(false)
      setDoing(null)
      abort.current = null
      input.current?.focus()
    }
  }

  const accept = () => {
    consimtamantAcordat = true
    const q = pending
    setPending(null)
    if (q) void ask(q)
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void ask(text)
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void ask(text)
    }
  }
  const reset = () => {
    abort.current?.abort()
    setMsgs([])
    setError(null)
    setText('')
  }

  if (data && !data.enabled) {
    return <p className="mt-8 border-l-4 border-caution pl-4">{m.asst_disabled()}</p>
  }

  return (
    <div className={`flex min-h-0 flex-col ${compact ? 'h-full' : 'mt-8 h-[min(42rem,78vh)]'}`}>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto pr-1">
        {msgs.length === 0 ? (
          <div className="mt-4">
            <p className="font-display text-xl font-bold [font-stretch:85%]">{m.asst_hello()}</p>
            <p className="mt-2 text-ink-soft">{m.asst_hello_body()}</p>
            <ul className="mt-5 grid list-none gap-2 p-0">
              {starters().map((q) => (
                <li key={q}>
                  <Button
                    onClick={() => void ask(q)}
                    className="w-full justify-start px-3 text-left"
                  >
                    {q}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol aria-live="polite" className="grid gap-6 py-2">
            {msgs.map((x, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lista doar crește; mesajele nu se reordonează
              <li key={i} className={x.role === 'user' ? 'flex justify-end' : ''}>
                {x.role === 'user' ? (
                  <p className="max-w-[85%] whitespace-pre-wrap bg-paper-deep px-3 py-2">
                    {x.content}
                  </p>
                ) : (
                  <div className="border-l-4 border-stamp pl-4">
                    <p className="text-sm font-bold text-stamp">{m.asst_name()}</p>
                    {x.tools.map((t, j) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: idem
                      <ToolResult key={j} name={t.name} result={t.result} />
                    ))}
                    {x.content ? (
                      <div className="mt-2">
                        <Markdown text={x.content} />
                      </div>
                    ) : null}
                    {i === msgs.length - 1 && busy && !x.content ? (
                      <p className="mt-2 text-sm text-ink-soft" role="status">
                        {doing && activity[doing] ? activity[doing]() : m.asst_thinking()}
                      </p>
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        {error ? (
          <p role="alert" className="mt-4 border-l-4 border-caution pl-4">
            {error}
          </p>
        ) : null}
      </div>
      <form onSubmit={onSubmit} className="mt-3 grid gap-2 border-t border-ink/20 pt-3">
        <Field.Root className="grid">
          <Field.Label className="sr-only">{m.asst_label()}</Field.Label>
          <Field.Control
            render={<textarea ref={input} rows={2} maxLength={2000} onKeyDown={onKey} />}
            value={text}
            onValueChange={(v) => setText(String(v))}
            placeholder={m.asst_placeholder()}
            className="resize-none border border-ink bg-paper px-3 py-2 text-base focus:outline-2 focus:-outline-offset-1 focus:outline-ink"
          />
        </Field.Root>
        <div className="flex flex-wrap items-center gap-3">
          {busy ? (
            <Button onClick={() => abort.current?.abort()} className="px-5 font-bold">
              {m.asst_stop()}
            </Button>
          ) : (
            <Button type="submit" variant="plin" disabled={!text.trim()} className="px-5 font-bold">
              {m.asst_send()}
            </Button>
          )}
          {msgs.length ? (
            <Button variant="legatura" onClick={reset} className="font-normal">
              {m.asst_new()}
            </Button>
          ) : null}
          <span className="text-sm text-ink-soft">{m.asst_hint()}</span>
        </div>
        <p className="text-sm text-ink-soft">{m.asst_note()}</p>
      </form>
      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title={m.ai_consent_title()}
        description={m.ai_consent_body()}
        closeLabel={m.ai_consent_cancel()}
      >
        <p className="text-sm text-ink-soft">
          {m.ai_consent_more()} (<a href="/confidentialitate">{m.footer_privacy()}</a>,{' '}
          <a href="/transparenta-ai">{m.ai_title()}</a>)
        </p>
        <Button variant="plin" onClick={accept} className="mt-4 px-5 font-bold">
          {m.ai_consent_accept()}
        </Button>
      </Dialog>
    </div>
  )
}
