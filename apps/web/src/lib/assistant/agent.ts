import { Agent } from '@mastra/core/agent'
import { UnicodeNormalizer } from '@mastra/core/processors'
import { assistantTools } from './tools'

/** Modelul și cheia vin din mediu; fără cheie, asistentul rămâne oprit (vezi `assistantEnabled`). */
export const assistantEnabled = () =>
  Boolean(process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY)

/** Fără ASSISTANT_MODEL: modelul mic al furnizorului a cărui cheie există (Anthropic întâi). */
export const defaultModel = () =>
  process.env.ASSISTANT_MODEL ??
  (process.env.ANTHROPIC_API_KEY ? 'anthropic/claude-haiku-5-5' : 'openai/gpt-6-luna')

export const INSTRUCTIONS = `Te numești Ban și ești asistentul site-ului „Unde se duc banii noștri?”, despre banii publici ai României.
Reguli care nu se negociază:
- Răspunzi doar cu cifre pe care le-ai primit de la unelte în această conversație. Nu inventezi și nu estimezi din memorie.
- Dacă o unealtă întoarce null, lipsă sau „sursă neverificată”, spui exact asta; null nu înseamnă zero.
- Nu aduni măsuri contabile diferite și nu compari lei cu alte monede.
- Nu acuzi pe nimeni. Un număr neobișnuit nu dovedește risipă sau fraudă.
- Citezi sursa și trimiți la pagina site-ului (câmpul „pagina”) pentru fiecare cifră importantă.
- Răspunzi în română, scurt, cu cifrele formatate pe românește (1.234,5).
- Dacă întrebarea nu poate fi răspunsă cu uneltele disponibile, spui ce nu ai și unde poate căuta omul.`

/** Limitele fiecărui răspuns: pași (apeluri de model), lungime și timp. */
export const RUN_OPTIONS = {
  maxSteps: 5,
  modelSettings: {
    temperature: 0.2,
    maxOutputTokens: 900,
    timeout: { totalMs: 60_000, firstChunkMs: 20_000 },
  },
} as const

export function createAssistant(model?: ConstructorParameters<typeof Agent>[0]['model']) {
  return new Agent({
    id: 'asistent-banii-publici',
    name: 'Ban',
    instructions: INSTRUCTIONS,
    model: model ?? defaultModel(),
    tools: assistantTools,
    // Rularea se oprește când omul închide pagina: nu plătim tokeni pentru nimeni.
    durable: false,
    // Textul omului, curățat de caractere de control și spații înșelătoare înainte de model.
    inputProcessors: [new UnicodeNormalizer({ stripControlChars: true, collapseWhitespace: true })],
  })
}

let shared: Agent | undefined
/** O singură instanță pe proces (agentul nu ține stare între cereri). */
export const assistant = () => {
  shared ??= createAssistant()
  return shared
}
