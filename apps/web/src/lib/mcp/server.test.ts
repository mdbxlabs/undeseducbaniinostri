import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { describe, expect, it } from 'vitest'
import { allowedOrigins, createLimiter, limiteazaCorpul, MAX_BODY_BYTES, respinge } from './garda'
import { REGULI } from './metodologie'
import { createMcpServer } from './server'

async function connect() {
  const [a, b] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '0' })
  await Promise.all([createMcpServer().connect(a), client.connect(b)])
  return client
}

const text = (r: Record<string, unknown>) =>
  JSON.parse((r.content as { type: string; text: string }[])[0]?.text ?? 'null')

describe('serverul MCP', () => {
  it('declară doar unelte de citire', async () => {
    const c = await connect()
    const { tools } = await c.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual(['list_datasets', 'query_dataset'])
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true)
  })

  it('trimite regulile de metodă în instrucțiuni și în list_datasets', async () => {
    const c = await connect()
    expect(c.getInstructions()).toContain(REGULI[1])
    const r = await c.callTool({ name: 'list_datasets', arguments: {} })
    expect(text(r).rules).toEqual([...REGULI])
  })

  it('oferă metodologia ca resursă și un prompt cu reguli', async () => {
    const c = await connect()
    const { resources } = await c.listResources()
    expect(resources.map((r) => r.uri)).toContain('udbn://metodologie')
    const res = await c.readResource({ uri: 'udbn://metodologie' })
    expect(JSON.stringify(res.contents)).toContain('null înseamnă lipsă')
    const p = await c.getPrompt({ name: 'intrebare_civica', arguments: { intrebare: 'Test?' } })
    expect(JSON.stringify(p.messages)).toContain('Test?')
  })

  it('respinge setul necunoscut și coloanele necunoscute, fără să inventeze date', async () => {
    const c = await connect()
    const r1 = await c.callTool({ name: 'query_dataset', arguments: { dataset: 'inexistent' } })
    expect(r1.isError).toBe(true)
    const r2 = await c.callTool({
      name: 'query_dataset',
      arguments: { dataset: 'surse', filters: { coloana_falsa: 'x' } },
    })
    expect(r2.isError).toBe(true)
  })

  it('limitează mărimea parametrilor', async () => {
    const c = await connect()
    const prea = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`c${i}`, 'x']))
    const r = await c.callTool({
      name: 'query_dataset',
      arguments: { dataset: 'surse', filters: prea },
    })
    expect(r.isError).toBe(true)
    const r2 = await c.callTool({
      name: 'query_dataset',
      arguments: { dataset: 'surse', limit: 500 },
    })
    expect(r2.isError).toBe(true)
  })

  it('registrul surselor se servește cu manifest și paginare', async () => {
    const c = await connect()
    const r = await c.callTool({ name: 'query_dataset', arguments: { dataset: 'surse', limit: 2 } })
    const d = text(r)
    expect(d.rows).toHaveLength(2)
    expect(d.total).toBeGreaterThan(2)
    expect(d.manifest.sha256).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('garda serverului MCP', () => {
  const req = (h: Record<string, string>) =>
    new Request('https://undeseducbaniinostri.ro/api/mcp', { method: 'POST', headers: h })

  it('lasă să treacă cererile fără origine și pe cele de pe site', () => {
    const l = createLimiter()
    expect(respinge(req({ 'x-forwarded-for': '203.0.113.1' }), l)).toBeNull()
    expect(
      respinge(
        req({ origin: 'https://undeseducbaniinostri.ro', 'x-forwarded-for': '203.0.113.1' }),
        l,
      ),
    ).toBeNull()
  })

  it('respinge originile necunoscute cu 403 și cererile prea mari cu 413', () => {
    const l = createLimiter()
    expect(respinge(req({ origin: 'https://rau.example' }), l)?.status).toBe(403)
    expect(respinge(req({ 'content-length': String(MAX_BODY_BYTES + 1) }), l)?.status).toBe(413)
  })

  it('originile suplimentare vin din configurare', () => {
    expect(allowedOrigins('https://a.example, https://b.example').has('https://b.example')).toBe(
      true,
    )
  })

  it('limitează ritmul pe rețea cu 429', () => {
    process.env.MCP_PER_IP_HOUR = '2'
    const l = createLimiter()
    delete process.env.MCP_PER_IP_HOUR
    const h = { 'x-forwarded-for': '198.51.100.9' }
    expect(respinge(req(h), l)).toBeNull()
    expect(respinge(req(h), l)).toBeNull()
    const r = respinge(req(h), l)
    expect(r?.status).toBe(429)
    expect(r?.headers.get('retry-after')).toBe('3600')
  })
})

describe('limiteazaCorpul', () => {
  const post = (body: BodyInit) =>
    new Request('https://exemplu.test/api/mcp', {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/json' },
    })

  it('respinge un corp peste plafon chiar fără Content-Length', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array(MAX_BODY_BYTES))
        c.enqueue(new Uint8Array(1))
        c.close()
      },
    })
    const r = await limiteazaCorpul(
      new Request('https://exemplu.test/api/mcp', {
        method: 'POST',
        body: stream,
        duplex: 'half',
      } as RequestInit),
    )
    expect(r instanceof Response && r.status).toBe(413)
  })

  it('păstrează un corp în limită, nealterat', async () => {
    const r = await limiteazaCorpul(post('{"a":1}'))
    expect(r instanceof Request).toBe(true)
    expect(await (r as Request).text()).toBe('{"a":1}')
  })

  it('lasă trecut o cerere fără corp', async () => {
    const r = await limiteazaCorpul(new Request('https://exemplu.test/api/mcp'))
    expect(r instanceof Request).toBe(true)
  })
})
