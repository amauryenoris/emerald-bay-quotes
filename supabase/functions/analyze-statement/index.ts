import { createClient } from 'npm:@supabase/supabase-js@2'
import { ExtractionError, explainApiError, extractStatement } from './extract.ts'

const MAX_PDF_BYTES = 20 * 1024 * 1024
const PDF_BASE64_PREFIX = 'JVBERi' // "%PDF" in base64

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } })

async function isActiveUser(authorization: string): Promise<boolean> {
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
  })
  const { data: userData, error } = await client.auth.getUser()
  if (error || !userData.user) return false
  const { data: profile } = await client
    .from('user_profiles')
    .select('is_active, deleted_at')
    .eq('id', userData.user.id)
    .maybeSingle()
  return profile?.is_active === true && profile.deleted_at === null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS })
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' })

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')?.trim()
  if (!apiKey) return json(500, { error: 'ANTHROPIC_API_KEY is not set in the Supabase function secrets' })

  const authorization = req.headers.get('Authorization') ?? ''
  if (!(await isActiveUser(authorization))) return json(401, { error: 'Sign in with an active account to analyze statements' })

  const body = await req.json().catch(() => null)
  const pdfBase64 = typeof body?.pdfBase64 === 'string' ? body.pdfBase64 : ''
  const approxBytes = Math.floor((pdfBase64.length * 3) / 4)
  if (approxBytes === 0 || approxBytes > MAX_PDF_BYTES || !pdfBase64.startsWith(PDF_BASE64_PREFIX)) {
    return json(400, { error: 'A PDF up to 20 MB is required in pdfBase64' })
  }

  try {
    return json(200, await extractStatement(pdfBase64, apiKey))
  } catch (error) {
    if (error instanceof ExtractionError) return json(422, { error: error.message })
    console.error('extraction failed:', error instanceof Error ? error.name : 'unknown error')
    return json(502, { error: explainApiError(error) })
  }
})
