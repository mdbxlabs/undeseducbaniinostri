import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createFileRoute } from '@tanstack/react-router'
import { createLimiter, limiteazaCorpul, respinge } from '../../lib/mcp/garda'
import { createMcpServer } from '../../lib/mcp/server'

const limiter = createLimiter()
const TIMEOUT_MS = 15_000

/** Server MCP public, doar citire, fără sesiuni (un server nou pentru fiecare cerere). */
async function handle(received: Request): Promise<Response> {
  const refuz = respinge(received, limiter)
  if (refuz) return refuz
  const limitat = await limiteazaCorpul(received)
  if (limitat instanceof Response) return limitat
  const request = limitat
  const server = createMcpServer()
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  await server.connect(transport)
  try {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<Response>((resolve) => {
      timer = setTimeout(
        () => resolve(Response.json({ eroare: 'Cererea a durat prea mult.' }, { status: 504 })),
        TIMEOUT_MS,
      )
    })
    try {
      return await Promise.race([transport.handleRequest(request), timeout])
    } finally {
      clearTimeout(timer)
    }
  } finally {
    // răspunsul JSON e deja complet; eliberăm resursele cererii
    void transport.close()
    void server.close()
  }
}

export const Route = createFileRoute('/api/mcp')({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      GET: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
})
