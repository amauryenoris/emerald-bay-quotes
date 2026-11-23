import Anthropic from 'npm:@anthropic-ai/sdk@1.6.0'
import { buildJsonSchema, extractionSchema, type Extraction } from './schema.ts'
import { SYSTEM_PROMPT, USER_PROMPT } from './prompt.ts'

const MODEL = 'claude-sonnet-5-5'
const MAX_TOKENS = 16000
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'
const REQUEST_TIMEOUT_MS = 120_000

export interface ExtractionResult {
  statement: Extraction
  extractedTotal: number
  reconciles: boolean
  usage: { inputTokens: number; outputTokens: number }
}

export class ExtractionError extends Error {}

const sumCents = (amounts: number[]): number => amounts.reduce((total, a) => total + Math.round(a * 100), 0)

export async function extractStatement(pdfBase64: string, apiKey: string): Promise<ExtractionResult> {
  const client = new Anthropic({ apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 })
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: buildJsonSchema() } },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 } },
          { type: 'text', text: USER_PROMPT },
        ],
      },
    ],
  } as Anthropic.Beta.MessageCreateParamsNonStreaming)

  if (response.stop_reason === 'refusal') throw new ExtractionError('The model declined to process this document')
  if (response.stop_reason === 'max_tokens') throw new ExtractionError('The extraction was cut off before it finished')

  const text = response.content.find((block) => block.type === 'text')
  if (!text || text.type !== 'text') throw new ExtractionError('The model returned no text')

  let parsed: unknown
  try {
    parsed = JSON.parse(text.text)
  } catch {
    throw new ExtractionError('The model returned invalid JSON')
  }

  const validated = extractionSchema.safeParse(parsed)
  if (!validated.success) {
    throw new ExtractionError(`The extraction failed validation: ${validated.error.issues.map((i) => i.message).join('; ')}`)
  }

  const statement = validated.data
  const extractedCents = sumCents(statement.credits.map((c) => c.amount))
  return {
    statement,
    extractedTotal: extractedCents / 100,
    reconciles: extractedCents === Math.round(statement.total_deposits_reported * 100),
    usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens },
  }
}

// Only the cause is returned, never the request: it holds a bank statement.
export function explainApiError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return 'The Anthropic API key was rejected. Check the ANTHROPIC_API_KEY secret in Supabase'
  if (error instanceof Anthropic.APIError && /credit balance/i.test(error.message)) {
    return 'The Anthropic account has no credits left. Add credits in Plans & Billing'
  }
  if (error instanceof Anthropic.RateLimitError) return 'Too many requests to the Anthropic API, try again in a minute'
  return 'The extraction service failed'
}
