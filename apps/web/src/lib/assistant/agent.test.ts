import { MastraLanguageModelV2Mock, simulateReadableStream } from '@mastra/core/test-utils/llm-mock'
import { describe, expect, it } from 'vitest'
import { createAssistant, RUN_OPTIONS } from './agent'

// Model simulat: primul pas cere unealta datorie_publica, al doilea scrie răspunsul.
// Verifică lanțul întreg (agent → unealtă reală → fluxul de evenimente) fără cheie AI.
function scripted() {
  let call = 0
  return new MastraLanguageModelV2Mock({
    doStream: async () => {
      call++
      const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 }
      const chunks: unknown[] =
        call === 1
          ? [
              { type: 'stream-start', warnings: [] },
              {
                type: 'tool-call',
                toolCallId: 't1',
                toolName: 'datoriePublica',
                input: '{}',
              },
              { type: 'finish', finishReason: 'tool-calls', usage },
            ]
          : [
              { type: 'stream-start', warnings: [] },
              { type: 'text-start', id: 'x' },
              { type: 'text-delta', id: 'x', delta: 'Datoria e în pagina Datorie.' },
              { type: 'text-end', id: 'x' },
              { type: 'finish', finishReason: 'stop', usage },
            ]
      return {
        stream: simulateReadableStream({ chunks }) as never,
      }
    },
  })
}

describe('asistent (model simulat)', () => {
  it('apelează unealta reală și răspunde cu text', async () => {
    const out = await createAssistant(scripted() as never).stream(
      [{ role: 'user', content: 'Cât e datoria publică?' }],
      { maxSteps: 3 },
    )
    const tools: unknown[] = []
    let text = ''
    for await (const c of out.fullStream) {
      if (c.type === 'tool-result') tools.push(c.payload.result)
      if (c.type === 'text-delta') text += c.payload.text
    }
    expect(text).toContain('Datoria')
    expect(tools).toHaveLength(1)
    expect((tools[0] as { pagina: string }).pagina).toBe('/datorie')
  })
})

describe('contextul paginii și curățarea textului', () => {
  it('modelul primește pagina ca context și textul fără caractere de control', async () => {
    let prompt = ''
    const model = new MastraLanguageModelV2Mock({
      doStream: async (opts: { prompt: unknown }) => {
        prompt = JSON.stringify(opts.prompt)
        const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 }
        return {
          stream: simulateReadableStream({
            chunks: [
              { type: 'stream-start', warnings: [] },
              { type: 'text-start', id: 'x' },
              { type: 'text-delta', id: 'x', delta: 'ok' },
              { type: 'text-end', id: 'x' },
              { type: 'finish', finishReason: 'stop', usage },
            ],
          }) as never,
        }
      },
    } as never)
    const out = await createAssistant(model as never).stream(
      [{ role: 'user', content: 'Ce e\u0007 aici?' }],
      { ...RUN_OPTIONS, context: [{ role: 'user', content: 'Omul se află pe pagina /datorie.' }] },
    )
    for await (const _ of out.fullStream) {
      // consumă fluxul
    }
    expect(prompt).toContain('/datorie')
    expect(prompt).not.toContain('\\u0007')
  })
})
