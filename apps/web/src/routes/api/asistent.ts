import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { assistant, assistantEnabled, RUN_OPTIONS } from '../../lib/assistant/agent'
import { RateLimiter } from '../../lib/assistant/limits'

const limiter = new RateLimiter()

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(12),
  pagina: z
    .string()
    .max(200)
    .regex(/^\/[A-Za-z0-9\-_/.?=&%]*$/)
    .optional(),
})

const line = (o: unknown) => `${JSON.stringify(o)}\n`

async function handle(request: Request): Promise<Response> {
  if (!assistantEnabled()) {
    return Response.json({ eroare: 'Asistentul nu este activ.' }, { status: 503 })
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'necunoscut'
  if (!limiter.allow(ip)) {
    return Response.json({ eroare: 'Prea multe întrebări. Încearcă mai târziu.' }, { status: 429 })
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ eroare: 'Cerere invalidă.' }, { status: 400 })

  const enc = new TextEncoder()
  const body = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(line(o)))
      try {
        const pagina = parsed.data.pagina
        const messages = parsed.data.messages.map((x) =>
          x.role === 'user'
            ? { role: 'user' as const, content: x.content }
            : { role: 'assistant' as const, content: x.content },
        )
        const out = await assistant().stream(messages, {
          ...RUN_OPTIONS,
          abortSignal: request.signal,
          // Pagina pe care se află omul: context pentru acest răspuns, nesalvat ca mesaj.
          ...(pagina
            ? {
                context: [
                  {
                    role: 'user' as const,
                    content: `Omul se află acum pe pagina site-ului: ${pagina}. Dacă întrebarea se referă la „aici”, la „asta” sau nu spune despre ce localitate, an sau subiect e vorba, folosește această pagină drept context.`,
                  },
                ],
              }
            : {}),
        })
        for await (const chunk of out.fullStream) {
          if (chunk.type === 'text-delta') send({ t: 'text', v: chunk.payload.text })
          else if (chunk.type === 'tool-call') send({ t: 'call', name: chunk.payload.toolName })
          else if (chunk.type === 'tool-result')
            send({ t: 'tool', name: chunk.payload.toolName, result: chunk.payload.result })
        }
        send({ t: 'end' })
      } catch (err) {
        // În jurnalul serverului doar tipul și mesajul erorii, fără întrebarea omului.
        console.error('asistent:', err instanceof Error ? `${err.name}: ${err.message}` : 'eroare')
        send({ t: 'error', message: 'Asistentul nu a putut răspunde acum.' })
      } finally {
        controller.close()
      }
    },
  })
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } })
}

export const Route = createFileRoute('/api/asistent')({
  server: { handlers: { POST: ({ request }) => handle(request) } },
})
