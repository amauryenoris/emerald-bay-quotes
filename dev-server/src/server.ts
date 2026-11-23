import 'dotenv/config'
import Anthropic from '@anthropic-ai/sdk'
import express from 'express'
import { ExtractionError, extractStatement, requireApiKey } from './extract.js'

const PORT = Number(process.env.PORT ?? 8787)
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN ?? 'http://localhost:5173'
const MAX_PDF_BYTES = 20 * 1024 * 1024
const PDF_MAGIC = '%PDF'

requireApiKey()

// Only the cause is returned, never the request: it holds a bank statement.
function explainApiError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return 'The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in dev-server/.env'
  if (error instanceof Anthropic.APIError && /credit balance/i.test(error.message)) {
    return 'The Anthropic account has no credits left. Add credits in Plans & Billing'
  }
  if (error instanceof Anthropic.RateLimitError) return 'Too many requests to the Anthropic API, try again in a minute'
  return 'The extraction service failed'
}

const app = express()
app.use(express.json({ limit: '30mb' }))

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  if (req.method === 'OPTIONS') {
    res.sendStatus(204)
    return
  }
  next()
})

app.post('/analyze-statement', async (req, res) => {
  const pdfBase64 = typeof req.body?.pdfBase64 === 'string' ? req.body.pdfBase64 : ''
  const pdf = Buffer.from(pdfBase64, 'base64')

  if (pdf.length === 0 || pdf.length > MAX_PDF_BYTES || pdf.subarray(0, 4).toString('latin1') !== PDF_MAGIC) {
    res.status(400).json({ error: 'A PDF up to 20 MB is required in pdfBase64' })
    return
  }

  try {
    const result = await extractStatement(pdf)
    console.log(`extracted ${result.statement.bank} ...${result.statement.account_last4}: ${result.statement.credits.length} credits, reconciles=${result.reconciles}`)
    res.json(result)
  } catch (error) {
    if (error instanceof ExtractionError) {
      res.status(422).json({ error: error.message })
      return
    }
    console.error('extraction failed:', error instanceof Error ? error.name : 'unknown error')
    res.status(502).json({ error: explainApiError(error) })
  }
})

app.listen(PORT, () => console.log(`FA dev server listening on http://localhost:${PORT}`))
